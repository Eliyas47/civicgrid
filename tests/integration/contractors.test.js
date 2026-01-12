'use strict';

require('dotenv').config({ path: '.env.test' });

const request = require('supertest');
const { createApp } = require('../../src/app');
const { Contractor } = require('../../src/models');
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

describe('Contractor Registry', () => {
  const adminToken = () => getToken(IDS.users.admin, 'admin');
  const applicantToken = () => getToken(IDS.users.applicant, 'applicant');
  const inspectorToken = () => getToken(IDS.users.inspector, 'inspector');
  const supervisorToken = () => getToken(IDS.users.supervisor, 'supervisor');

  it('admin can register a new contractor', async () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 2);

    const res = await request(app)
      .post('/api/v1/contractors')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({
        company_name: 'New Build Corp',
        registration_number: 'REG-NEW-001',
        licence_category: 'Grade A',
        licence_expiry: future.toISOString().split('T')[0],
        contact_email: 'newbuild@example.com',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.contractor.company_name).toBe('New Build Corp');
    expect(res.body.data.contractor.compliance_score).toBe(100);
    expect(res.body.data.contractor.risk_flag).toBe('NORMAL');
  });

  it('duplicate registration number returns 409', async () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 2);

    const res = await request(app)
      .post('/api/v1/contractors')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({
        company_name: 'Duplicate Corp',
        registration_number: 'REG-001', // already exists in fixtures
        licence_category: 'Grade B',
        licence_expiry: future.toISOString().split('T')[0],
      });

    expect(res.status).toBe(409);
  });

  it('non-admin cannot register contractor', async () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 2);

    const res = await request(app)
      .post('/api/v1/contractors')
      .set('Authorization', `Bearer ${applicantToken()}`)
      .send({
        company_name: 'Unauthorised Corp',
        registration_number: 'REG-UNAUTH',
        licence_category: 'Grade C',
        licence_expiry: future.toISOString().split('T')[0],
      });

    expect(res.status).toBe(403);
  });

  // TC-033: HIGH_RISK contractor flag triggers warning on permit submission
  it('TC-033: HIGH_RISK contractor triggers warning on permit submission', async () => {
    const res = await request(app)
      .post('/api/v1/permits')
      .set('Authorization', `Bearer ${applicantToken()}`)
      .send({
        permit_type_id: IDS.permitTypes.bc,
        site_address: 'High Risk Contractor Test',
        project_description: 'Contractor risk test',
        declared_valuation: 300000,
        contractor_id: IDS.contractors.high_risk,
      });

    expect(res.status).toBe(201);
    expect(res.body.warning).toMatch(/HIGH_RISK/i);
  });

  it('can view contractor profile', async () => {
    const res = await request(app)
      .get(`/api/v1/contractors/${IDS.contractors.valid}`)
      .set('Authorization', `Bearer ${applicantToken()}`);

    expect(res.status).toBe(200);
    expect(res.body.data.contractor.company_name).toBe('Addis Build Co');
  });

  describe('Compliance Score', () => {
    it('compliance score decrements when violation is raised against contractor permit', async () => {
      const inspectorToken = getToken(IDS.users.inspector, 'inspector');

      // Get initial score
      const before = await Contractor.findByPk(IDS.contractors.valid);
      const initialScore = before.compliance_score;

      // Create permit with this contractor
      const permitRes = await request(app)
        .post('/api/v1/permits')
        .set('Authorization', `Bearer ${applicantToken()}`)
        .send({
          permit_type_id: IDS.permitTypes.bc,
          site_address: 'Score Test Site',
          project_description: 'Score test',
          declared_valuation: 300000,
          contractor_id: IDS.contractors.valid,
        });
      const permitId = permitRes.body.data.permit.id;

      // Raise a violation
      await request(app)
        .post('/api/v1/violations')
        .set('Authorization', `Bearer ${inspectorToken}`)
        .send({
          permit_id: permitId,
          violation_category: 'DOCUMENTATION',
          severity: 'MINOR',
          description: 'Missing permit display.',
        });

      await before.reload();
      expect(before.compliance_score).toBeLessThan(initialScore);
    });

    // TC-010 equivalent: score RECOVERS on violation resolution
    it('compliance score increments when violation is resolved', async () => {
      const inspectorToken = getToken(IDS.users.inspector, 'inspector');
      const supervisorToken = getToken(IDS.users.supervisor, 'supervisor');

      // Use high_risk contractor to test recovery
      const contractor = await Contractor.findByPk(IDS.contractors.high_risk);
      const scoreBefore = contractor.compliance_score;

      const permitRes = await request(app)
        .post('/api/v1/permits')
        .set('Authorization', `Bearer ${applicantToken()}`)
        .send({
          permit_type_id: IDS.permitTypes.bc,
          site_address: 'Score Recovery Site',
          project_description: 'Recovery test',
          declared_valuation: 300000,
          contractor_id: IDS.contractors.high_risk,
        });
      const permitId = permitRes.body.data.permit.id;

      const violationRes = await request(app)
        .post('/api/v1/violations')
        .set('Authorization', `Bearer ${inspectorToken}`)
        .send({
          permit_id: permitId,
          violation_category: 'DOCUMENTATION',
          severity: 'MINOR',
          description: 'Permit not displayed.',
        });
      const violationId = violationRes.body.data.violation.id;

      await contractor.reload();
      const scoreAfterViolation = contractor.compliance_score;
      expect(scoreAfterViolation).toBeLessThan(scoreBefore);

      // Resolve violation
      await request(app)
        .post(`/api/v1/violations/${violationId}/resolve`)
        .set('Authorization', `Bearer ${inspectorToken}`)
        .send({});

      await contractor.reload();
      expect(contractor.compliance_score).toBeGreaterThan(scoreAfterViolation);
    });
  });
});

// @staged 2026-01-12
