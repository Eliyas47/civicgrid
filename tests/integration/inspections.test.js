'use strict';

require('dotenv').config({ path: '.env.test' });

const request = require('supertest');
const { createApp } = require('../../src/app');
const { sequelize, Permit, PermitFee, Inspection, RemediationWorkOrder } = require('../../src/models');
const { setupTestDb, teardownTestDb, getToken } = require('../helpers/testDb');
const { IDS } = require('../fixtures');

let app;

beforeAll(async () => {
  await setupTestDb();
  app = createApp();
});

afterAll(async () => {
  await teardownTestDb();
});

// Helper: create a permit and advance to ACTIVE (issued)
async function createActivePermit() {
  const applicantToken = getToken(IDS.users.applicant, 'applicant');
  const officerToken = getToken(IDS.users.permit_officer, 'permit_officer');
  const supervisorToken = getToken(IDS.users.supervisor, 'supervisor');

  // Submit
  const submitRes = await request(app)
    .post('/api/v1/permits')
    .set('Authorization', `Bearer ${applicantToken}`)
    .send({
      permit_type_id: IDS.permitTypes.bc,
      site_address: 'Inspection Test Site',
      project_description: 'Inspection chain test',
      declared_valuation: 300000,
    });
  const permitId = submitRes.body.data.permit.id;

  // Pay fee
  const feeRes = await request(app)
    .get(`/api/v1/permits/${permitId}/fee`)
    .set('Authorization', `Bearer ${applicantToken}`);
  const amount = parseFloat(feeRes.body.data.fee.final_amount);

  await request(app)
    .post(`/api/v1/permits/${permitId}/fee/pay`)
    .set('Authorization', `Bearer ${applicantToken}`)
    .send({ amount_paid: amount, payment_reference: 'REF-INSP-001', payment_channel: 'BANK', payment_date: '2026-06-01' });

  // Advance DR → TA → ZC → DSO → APPROVED
  const stages = ['DOCUMENT_REVIEW', 'TECHNICAL_ASSESSMENT', 'ZONING_CLEARANCE', 'DIRECTOR_SIGN_OFF'];
  for (let i = 0; i < stages.length; i++) {
    const token = i === 3 ? supervisorToken : officerToken;
    await request(app)
      .post(`/api/v1/permits/${permitId}/advance`)
      .set('Authorization', `Bearer ${token}`)
      .send({});
  }

  // Issue
  await request(app)
    .post(`/api/v1/permits/${permitId}/issue`)
    .set('Authorization', `Bearer ${officerToken}`)
    .send({});

  return permitId;
}

describe('Inspection Chain', () => {
  let permitId;

  beforeEach(async () => {
    permitId = await createActivePermit();
  });

  // TC-021: Scheduling phase 2 before phase 1 passes returns 409
  it('TC-021: scheduling phase 2 before phase 1 passes returns 409', async () => {
    const token = getToken(IDS.users.applicant, 'applicant');

    const res = await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/2/schedule`)
      .set('Authorization', `Bearer ${token}`)
      .send({ scheduled_date: '2026-07-15' });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/previous phase|sequence 1/i);
  });

  it('can schedule phase 1 successfully', async () => {
    const token = getToken(IDS.users.applicant, 'applicant');

    const res = await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/schedule`)
      .set('Authorization', `Bearer ${token}`)
      .send({ scheduled_date: '2026-07-10' });

    expect(res.status).toBe(200);
    expect(res.body.data.inspection.status).toBe('SCHEDULED');
    expect(res.body.data.inspection.scheduled_date).toBe('2026-07-10');
  });

  // TC-022: Failed inspection creates remediation_work_order
  it('TC-022: recording FAILED outcome creates a remediation work order', async () => {
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const inspectorToken = getToken(IDS.users.inspector, 'inspector');

    // Schedule phase 1
    await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/schedule`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ scheduled_date: '2026-07-10' });

    // Record FAILED outcome
    const failRes = await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/outcome`)
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({
        outcome: 'FAILED',
        outcome_notes: 'Foundation depth insufficient.',
        remediation: {
          deficiency_description: 'Foundation depth below specification.',
          required_actions: 'Excavate to required depth and re-pour.',
        },
      });

    expect(failRes.status).toBe(200);
    expect(failRes.body.data.inspection.status).toBe('FAILED');

    // Verify remediation work order was created
    const remediation = await RemediationWorkOrder.findOne({ where: { permit_id: permitId } });
    expect(remediation).not.toBeNull();
    expect(remediation.status).toBe('OPEN');
  });

  // TC-023: Scheduling phase 2 while open remediation exists returns 409
  it('TC-023: cannot schedule phase 2 while open remediation exists on phase 1', async () => {
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const inspectorToken = getToken(IDS.users.inspector, 'inspector');

    // Schedule and fail phase 1
    await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/schedule`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ scheduled_date: '2026-07-10' });

    await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/outcome`)
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({ outcome: 'FAILED', outcome_notes: 'Failed.' });

    // Now try to schedule phase 2 — should fail due to open remediation
    // First, pass phase 1 by re-scheduling and passing
    // Instead, test the direct block: set phase 1 to PASSED but leave remediation OPEN
    const inspections = await Inspection.findAll({ where: { permit_id: permitId }, order: [['sequence', 'ASC']] });
    await inspections[0].update({ status: 'PASSED' });
    // Remediation is still OPEN

    const res = await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/2/schedule`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ scheduled_date: '2026-07-20' });

    expect(res.status).toBe(409);
    expect(res.body.message).toMatch(/remediation/i);
  });

  // TC-024: DEFERRED outcome sets phase back to PENDING
  it('TC-024: DEFERRED outcome resets phase to PENDING and clears scheduled_date', async () => {
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const inspectorToken = getToken(IDS.users.inspector, 'inspector');

    await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/schedule`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ scheduled_date: '2026-07-10' });

    const deferRes = await request(app)
      .post(`/api/v1/permits/${permitId}/inspections/1/outcome`)
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({ outcome: 'DEFERRED', outcome_notes: 'Inspector unavailable.' });

    expect(deferRes.status).toBe(200);
    expect(deferRes.body.data.inspection.status).toBe('PENDING');
    expect(deferRes.body.data.inspection.scheduled_date).toBeNull();
    expect(deferRes.body.data.inspection.inspector_id).toBeNull();
  });
});

// @staged 2025-10-14
