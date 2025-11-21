'use strict';

require('dotenv').config({ path: '.env.test' });

const request = require('supertest');
const { createApp } = require('../../src/app');
const { Fine, Violation, Permit } = require('../../src/models');
const { setupTestDb, teardownTestDb, getToken } = require('../helpers/testDb');
const { IDS } = require('../fixtures');
const { runAccrual } = require('../../src/services/fineAccrual.service');

let app;

beforeAll(async () => {
  await setupTestDb();
  app = createApp();
});

afterAll(async () => {
  await teardownTestDb();
});

// Helper: create permit with a violation and fine
async function createPermitWithViolation(severity = 'MAJOR') {
  const applicantToken = getToken(IDS.users.applicant, 'applicant');
  const inspectorToken = getToken(IDS.users.inspector, 'inspector');

  const permitRes = await request(app)
    .post('/api/v1/permits')
    .set('Authorization', `Bearer ${applicantToken}`)
    .send({
      permit_type_id: IDS.permitTypes.bc,
      site_address: '99 Fine Test Street',
      project_description: 'Fine test permit',
      declared_valuation: 500000,
    });
  const permitId = permitRes.body.data.permit.id;

  const violationRes = await request(app)
    .post('/api/v1/violations')
    .set('Authorization', `Bearer ${inspectorToken}`)
    .send({
      permit_id: permitId,
      violation_category: 'SAFETY_HAZARD',
      severity,
      description: 'Missing scaffolding on site.',
    });

  const violation = violationRes.body.data.violation;
  const fine = violation.fine;

  return { permitId, violationId: violation.id, fineId: fine.id };
}

describe('Fine Issuance', () => {
  // TC-027: Fine amount uses correct category and severity multipliers
  it('TC-027: SAFETY_HAZARD MAJOR fine = 10000 * 2.0 * 1.5 = 30000', async () => {
    const { fineId } = await createPermitWithViolation('MAJOR');

    const res = await request(app)
      .get(`/api/v1/fines/${fineId}`)
      .set('Authorization', `Bearer ${getToken(IDS.users.applicant, 'applicant')}`);

    expect(res.status).toBe(200);
    // baseFine=10000, severity=MAJOR(2.0), permitTypeMultiplier=1.5 → 30000
    expect(parseFloat(res.body.data.fine.issued_amount)).toBe(30000);
    expect(parseFloat(res.body.data.fine.total_outstanding)).toBe(30000);
    expect(res.body.data.fine.status).toBe('UNPAID');
  });

  it('CRITICAL violation creates enforcement hold on permit', async () => {
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const inspectorToken = getToken(IDS.users.inspector, 'inspector');

    const permitRes = await request(app)
      .post('/api/v1/permits')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        permit_type_id: IDS.permitTypes.bc,
        site_address: 'Critical Violation Site',
        project_description: 'Critical violation test',
        declared_valuation: 300000,
      });
    const permitId = permitRes.body.data.permit.id;

    await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({
        permit_id: permitId,
        violation_category: 'STRUCTURAL_DEVIATION',
        severity: 'CRITICAL',
        description: 'Building beyond approved footprint.',
      });

    const permitCheck = await request(app)
      .get(`/api/v1/permits/${permitId}`)
      .set('Authorization', `Bearer ${applicantToken}`);

    expect(permitCheck.body.data.permit.enforcement_hold).toBe(true);
  });

  // TC-025 / TC-026 tested via this: CRITICAL violation sets hold; trying to advance fails
  it('TC-026: advancing permit with active enforcement hold returns 409', async () => {
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const officerToken = getToken(IDS.users.permit_officer, 'permit_officer');
    const inspectorToken = getToken(IDS.users.inspector, 'inspector');

    const permitRes = await request(app)
      .post('/api/v1/permits')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        permit_type_id: IDS.permitTypes.bc,
        site_address: 'Hold Test Site',
        project_description: 'Enforcement hold test',
        declared_valuation: 300000,
      });
    const permitId = permitRes.body.data.permit.id;

    await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({
        permit_id: permitId,
        violation_category: 'STRUCTURAL_DEVIATION',
        severity: 'CRITICAL',
        description: 'Critical violation.',
      });

    const advanceRes = await request(app)
      .post(`/api/v1/permits/${permitId}/advance`)
      .set('Authorization', `Bearer ${officerToken}`)
      .send({});

    expect(advanceRes.status).toBe(409);
    expect(advanceRes.body.message).toMatch(/enforcement hold/i);
  });
});

describe('Fine Payment', () => {
  // TC-028: Over-payment sets status PAID, not over-paid
  it('TC-028: over-payment clamps to outstanding and sets status PAID', async () => {
    const { fineId } = await createPermitWithViolation('MINOR');
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    const fineRes = await request(app)
      .get(`/api/v1/fines/${fineId}`)
      .set('Authorization', `Bearer ${applicantToken}`);
    const outstanding = parseFloat(fineRes.body.data.fine.total_outstanding);

    const payRes = await request(app)
      .post(`/api/v1/fines/${fineId}/pay`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        amount_paid: outstanding * 2, // deliberate overpayment
        payment_reference: 'REF-OVER-001',
        payment_channel: 'BANK',
        payment_date: '2026-06-01',
      });

    expect(payRes.status).toBe(200);
    expect(payRes.body.data.fine.status).toBe('PAID');
    expect(parseFloat(payRes.body.data.fine.total_outstanding)).toBe(0);
    // total_paid should not exceed original outstanding
    expect(parseFloat(payRes.body.data.fine.total_paid)).toBe(outstanding);
  });

  it('cannot pay a DISMISSED fine', async () => {
    const supervisorToken = getToken(IDS.users.supervisor, 'supervisor');
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const { fineId, violationId } = await createPermitWithViolation('MINOR');

    await request(app)
      .post(`/api/v1/violations/${violationId}/dismiss`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ justification: 'Dismissed for test.' });

    const payRes = await request(app)
      .post(`/api/v1/fines/${fineId}/pay`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ amount_paid: 100, payment_reference: 'REF', payment_channel: 'BANK', payment_date: '2026-06-01' });

    expect(payRes.status).toBe(409);
  });
});

describe('Fine Accrual', () => {
  it('accrual runs on fines past grace period and adds simple interest', async () => {
    const { fineId } = await createPermitWithViolation('MINOR');

    // Manually back-date grace_period_expiry to past
    const fine = await Fine.findByPk(fineId);
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    await fine.update({
      grace_period_expiry: pastDate.toISOString().split('T')[0],
      last_accrual_date: null,
    });

    const beforeAccrued = parseFloat(fine.accrued_interest);

    // Run accrual
    const result = await runAccrual();
    expect(result.processed).toBeGreaterThanOrEqual(1);

    await fine.reload();
    expect(parseFloat(fine.accrued_interest)).toBeGreaterThan(beforeAccrued);
  });

  it('idempotency: re-running accrual on same date adds no additional interest', async () => {
    const { fineId } = await createPermitWithViolation('MINOR');

    const fine = await Fine.findByPk(fineId);
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    const runDate = new Date().toISOString().split('T')[0];

    await fine.update({
      grace_period_expiry: pastDate.toISOString().split('T')[0],
      last_accrual_date: null,
    });

    // First run
    await runAccrual(runDate);
    await fine.reload();
    const afterFirst = parseFloat(fine.accrued_interest);

    // Second run on same date
    const result2 = await runAccrual(runDate);
    await fine.reload();

    expect(parseFloat(fine.accrued_interest)).toBe(afterFirst);
    expect(result2.skipped).toBeGreaterThanOrEqual(1);
  });

  it('UNDER_APPEAL fines are not accrued', async () => {
    const { fineId } = await createPermitWithViolation('MINOR');

    const fine = await Fine.findByPk(fineId);
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 5);
    await fine.update({
      grace_period_expiry: pastDate.toISOString().split('T')[0],
      status: 'UNDER_APPEAL',
      last_accrual_date: null,
    });

    await runAccrual();
    await fine.reload();

    expect(parseFloat(fine.accrued_interest)).toBe(0); // no interest added
  });
});

// @staged 2025-11-21
