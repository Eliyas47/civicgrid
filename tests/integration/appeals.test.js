'use strict';

require('dotenv').config({ path: '.env.test' });

const request = require('supertest');
const { createApp } = require('../../src/app');
const { Fine, Violation } = require('../../src/models');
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

async function createFineForAppeal(daysAgo = 0) {
  const applicantToken = getToken(IDS.users.applicant, 'applicant');
  const inspectorToken = getToken(IDS.users.inspector, 'inspector');

  const permitRes = await request(app)
    .post('/api/v1/permits')
    .set('Authorization', `Bearer ${applicantToken}`)
    .send({
      permit_type_id: IDS.permitTypes.bc,
      site_address: 'Appeal Test Site',
      project_description: 'Appeal test',
      declared_valuation: 300000,
    });
  const permitId = permitRes.body.data.permit.id;

  const violationRes = await request(app)
    .post('/api/v1/violations')
    .set('Authorization', `Bearer ${inspectorToken}`)
    .send({
      permit_id: permitId,
      violation_category: 'DOCUMENTATION',
      severity: 'MINOR',
      description: 'Missing permit display on site.',
    });

  const fineId = violationRes.body.data.violation.fine.id;

  // If daysAgo > 0, back-date the fine's created_at to simulate old fine
  if (daysAgo > 0) {
    const fine = await Fine.findByPk(fineId);
    const oldDate = new Date();
    oldDate.setDate(oldDate.getDate() - daysAgo);
    // Manually update created_at using the model
    await fine.update({ grace_period_expiry: oldDate.toISOString().split('T')[0] });
    // Also update the fine's created_at in DB directly via sequelize
    await Fine.update({ created_at: oldDate }, { where: { id: fineId } });
  }

  return { permitId, fineId };
}

describe('Appeal Filing', () => {
  // TC-030: Filing fine appeal sets fine status to UNDER_APPEAL and suspends accrual
  it('TC-030: filing appeal sets fine status to UNDER_APPEAL', async () => {
    const { fineId } = await createFineForAppeal();
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    const appealRes = await request(app)
      .post('/api/v1/appeals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        appeal_type: 'FINE',
        reference_id: fineId,
        grounds: 'The violation was incorrectly categorised.',
      });

    expect(appealRes.status).toBe(201);
    expect(appealRes.body.data.appeal.status).toBe('OPEN');
    expect(appealRes.body.data.appeal.appeal_type).toBe('FINE');

    // Verify fine status
    const fine = await Fine.findByPk(fineId);
    expect(fine.status).toBe('UNDER_APPEAL');
  });

  // TC-029: Filing appeal after window returns 422
  it('TC-029: filing appeal after window returns 422 with deadline info', async () => {
    const { fineId } = await createFineForAppeal(25); // 25 days ago = past 21-day window
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    const appealRes = await request(app)
      .post('/api/v1/appeals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        appeal_type: 'FINE',
        reference_id: fineId,
        grounds: 'Late appeal attempt.',
      });

    expect(appealRes.status).toBe(422);
    expect(appealRes.body.message).toMatch(/window has closed|deadline/i);
  });

  it('cannot file a second appeal on a fine already under appeal', async () => {
    const { fineId } = await createFineForAppeal();
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    // First appeal
    await request(app)
      .post('/api/v1/appeals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ appeal_type: 'FINE', reference_id: fineId, grounds: 'First appeal.' });

    // Second appeal attempt
    const secondRes = await request(app)
      .post('/api/v1/appeals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ appeal_type: 'FINE', reference_id: fineId, grounds: 'Second appeal attempt.' });

    expect(secondRes.status).toBe(409);
  });
});

describe('Adjudication', () => {
  async function createAndFileAppeal() {
    const { fineId } = await createFineForAppeal();
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    const appealRes = await request(app)
      .post('/api/v1/appeals')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({ appeal_type: 'FINE', reference_id: fineId, grounds: 'Appeal grounds.' });

    return { appealId: appealRes.body.data.appeal.id, fineId };
  }

  // TC-031: Adjudication REDUCED updates outstanding fine correctly
  it('TC-031: REDUCED adjudication reduces fine outstanding amount', async () => {
    const { appealId, fineId } = await createAndFileAppeal();
    const adjudicatorToken = getToken(IDS.users.adjudicator, 'adjudicator');

    const fine = await Fine.findByPk(fineId);
    const originalAmount = parseFloat(fine.issued_amount);

    const decideRes = await request(app)
      .post(`/api/v1/appeals/${appealId}/decide`)
      .set('Authorization', `Bearer ${adjudicatorToken}`)
      .send({
        outcome: 'REDUCED',
        reduction_percentage: 50,
        outcome_notes: 'Partial mitigation recognised.',
      });

    expect(decideRes.status).toBe(200);
    expect(decideRes.body.data.appeal.outcome).toBe('REDUCED');

    await fine.reload();
    expect(parseFloat(fine.issued_amount)).toBeCloseTo(originalAmount * 0.5, 2);
  });

  // TC-032: Adjudication UPHELD resumes accrual without retroactive interest
  it('TC-032: UPHELD adjudication resumes fine status to UNPAID (no retroactive interest)', async () => {
    const { appealId, fineId } = await createAndFileAppeal();
    const adjudicatorToken = getToken(IDS.users.adjudicator, 'adjudicator');

    const decideRes = await request(app)
      .post(`/api/v1/appeals/${appealId}/decide`)
      .set('Authorization', `Bearer ${adjudicatorToken}`)
      .send({
        outcome: 'UPHELD',
        outcome_notes: 'No grounds for reduction.',
      });

    expect(decideRes.status).toBe(200);
    expect(decideRes.body.data.appeal.outcome).toBe('UPHELD');

    const fine = await Fine.findByPk(fineId);
    expect(fine.status).toBe('UNPAID');
    expect(fine.appeal_suspension_start).toBeNull();
    // Accrued interest should not have retroactively grown during appeal
    expect(parseFloat(fine.accrued_interest)).toBe(0);
  });

  it('DISMISSED adjudication waives the fine', async () => {
    const { appealId, fineId } = await createAndFileAppeal();
    const adjudicatorToken = getToken(IDS.users.adjudicator, 'adjudicator');

    await request(app)
      .post(`/api/v1/appeals/${appealId}/decide`)
      .set('Authorization', `Bearer ${adjudicatorToken}`)
      .send({ outcome: 'DISMISSED', outcome_notes: 'Violation not substantiated.' });

    const fine = await Fine.findByPk(fineId);
    expect(fine.status).toBe('DISMISSED');
  });

  it('appeal withdrawal resumes fine accrual', async () => {
    const { appealId, fineId } = await createAndFileAppeal();
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    await request(app)
      .post(`/api/v1/appeals/${appealId}/withdraw`)
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({});

    const fine = await Fine.findByPk(fineId);
    expect(fine.status).toBe('UNPAID');
    expect(fine.appeal_suspension_start).toBeNull();
  });
});

// @staged 2025-11-24
