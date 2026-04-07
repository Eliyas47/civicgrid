'use strict';

require('dotenv').config({ path: '.env.test' });

const request = require('supertest');
const { createApp } = require('../../src/app');
const { Permit, Violation, Fine, Contractor } = require('../../src/models');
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

// Helper: create a permit for violation testing
async function createPermit(valuation = 300000) {
  const applicantToken = getToken(IDS.users.applicant, 'applicant');
  const res = await request(app)
    .post('/api/v1/permits')
    .set('Authorization', `Bearer ${applicantToken}`)
    .send({
      permit_type_id: IDS.permitTypes.bc,
      site_address: '55 Violation Test Ave, Addis Ababa',
      project_description: 'Violation integration test',
      declared_valuation: valuation,
    });
  return res.body.data.permit;
}

describe('Violation Creation', () => {
  const inspectorToken = () => getToken(IDS.users.inspector, 'inspector');
  const officerToken = () => getToken(IDS.users.permit_officer, 'permit_officer');
  const supervisorToken = () => getToken(IDS.users.supervisor, 'supervisor');

  it('inspector can raise a violation against a permit', async () => {
    const permit = await createPermit();

    const res = await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({
        permit_id: permit.id,
        violation_category: 'DOCUMENTATION',
        severity: 'MINOR',
        description: 'Permit not displayed at site entrance.',
        site_evidence_reference: 'PHOTO-REF-001',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.violation.resolution_status).toBe('OPEN');
    expect(res.body.data.violation.severity).toBe('MINOR');
    expect(res.body.data.violation.violation_category).toBe('DOCUMENTATION');
    // Fine should be auto-created
    expect(res.body.data.violation.fine).toBeDefined();
    expect(parseFloat(res.body.data.violation.fine.issued_amount)).toBeGreaterThan(0);
  });

  it('CRITICAL violation sets enforcement_hold on the permit', async () => {
    const permit = await createPermit();
    const applicantToken = getToken(IDS.users.applicant, 'applicant');

    await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({
        permit_id: permit.id,
        violation_category: 'STRUCTURAL_DEVIATION',
        severity: 'CRITICAL',
        description: 'Building constructed beyond approved footprint by 3 metres.',
      });

    const permitCheck = await Permit.findByPk(permit.id);
    expect(permitCheck.enforcement_hold).toBe(true);
  });

  it('can raise a site violation without a permit_id', async () => {
    const res = await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({
        site_address: '77 Unpermitted Construction Road',
        violation_category: 'UNPERMITTED_WORK',
        severity: 'MAJOR',
        description: 'Construction in progress with no active permit.',
      });

    expect(res.status).toBe(201);
    expect(res.body.data.violation.permit_id).toBeNull();
  });

  it('returns 403 when non-inspector tries to raise a violation', async () => {
    const permit = await createPermit();

    const res = await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${officerToken()}`)
      .send({
        permit_id: permit.id,
        violation_category: 'DOCUMENTATION',
        severity: 'MINOR',
        description: 'Unauthorized attempt.',
      });

    expect(res.status).toBe(403);
  });

  it('returns 401 without authentication', async () => {
    const res = await request(app)
      .post('/api/v1/violations')
      .send({
        site_address: '99 Test Street',
        violation_category: 'DOCUMENTATION',
        severity: 'MINOR',
        description: 'No auth.',
      });

    expect(res.status).toBe(401);
  });
});

describe('Violation Fine Amounts by Category and Severity', () => {
  const inspectorToken = () => getToken(IDS.users.inspector, 'inspector');

  const CASES = [
    // [category, severity, expected_base, expected_severity_mult, permit_type_mult]
    // base_fine * severity_mult * permit_type_mult (BC = 1.5)
    { category: 'DOCUMENTATION', severity: 'MINOR', baseFine: 2000, severityMult: 1.0, ptMult: 1.5, expected: 3000 },
    { category: 'SAFETY_HAZARD', severity: 'MAJOR', baseFine: 10000, severityMult: 2.0, ptMult: 1.5, expected: 30000 },
    { category: 'STRUCTURAL_DEVIATION', severity: 'CRITICAL', baseFine: 15000, severityMult: 4.0, ptMult: 1.5, expected: 90000 },
    { category: 'UNPERMITTED_WORK', severity: 'MAJOR', baseFine: 20000, severityMult: 2.0, ptMult: 1.5, expected: 60000 },
    { category: 'ENVIRONMENTAL', severity: 'MINOR', baseFine: 8000, severityMult: 1.0, ptMult: 1.5, expected: 12000 },
  ];

  for (const tc of CASES) {
    it(`${tc.category} ${tc.severity} fine = ${tc.expected} ETB`, async () => {
      const permit = await createPermit();

      const res = await request(app)
        .post('/api/v1/violations')
        .set('Authorization', `Bearer ${inspectorToken()}`)
        .send({
          permit_id: permit.id,
          violation_category: tc.category,
          severity: tc.severity,
          description: `Fine calculation test for ${tc.category} ${tc.severity}`,
        });

      expect(res.status).toBe(201);
      expect(parseFloat(res.body.data.violation.fine.issued_amount)).toBe(tc.expected);
    });
  }
});

describe('Violation Resolution', () => {
  const inspectorToken = () => getToken(IDS.users.inspector, 'inspector');
  const supervisorToken = () => getToken(IDS.users.supervisor, 'supervisor');

  async function createViolation(severity = 'MINOR') {
    const permit = await createPermit();
    const res = await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({
        permit_id: permit.id,
        violation_category: 'DOCUMENTATION',
        severity,
        description: 'Test violation for resolution.',
      });
    return { violation: res.body.data.violation, permitId: permit.id };
  }

  it('inspector can resolve a violation and enforcement hold is lifted', async () => {
    const { violation, permitId } = await createViolation('CRITICAL');

    // Verify hold is set
    let permit = await Permit.findByPk(permitId);
    expect(permit.enforcement_hold).toBe(true);

    // Resolve the violation
    const res = await request(app)
      .post(`/api/v1/violations/${violation.id}/resolve`)
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({});

    expect(res.status).toBe(200);
    expect(res.body.data.violation.resolution_status).toBe('RESOLVED');

    // Hold should be lifted
    permit = await Permit.findByPk(permitId);
    expect(permit.enforcement_hold).toBe(false);
  });

  it('supervisor can dismiss a violation with justification', async () => {
    const { violation } = await createViolation('MINOR');

    const res = await request(app)
      .post(`/api/v1/violations/${violation.id}/dismiss`)
      .set('Authorization', `Bearer ${supervisorToken()}`)
      .send({ justification: 'Inspection found no actual violation after review.' });

    expect(res.status).toBe(200);
    expect(res.body.data.violation.resolution_status).toBe('DISMISSED');
  });

  it('dismissing a violation also dismisses the associated fine', async () => {
    const { violation } = await createViolation('MINOR');

    await request(app)
      .post(`/api/v1/violations/${violation.id}/dismiss`)
      .set('Authorization', `Bearer ${supervisorToken()}`)
      .send({ justification: 'Error in recording.' });

    const fine = await Fine.findOne({ where: { violation_id: violation.id } });
    expect(fine.status).toBe('DISMISSED');
  });

  it('dismiss without justification returns 422', async () => {
    const { violation } = await createViolation('MINOR');

    const res = await request(app)
      .post(`/api/v1/violations/${violation.id}/dismiss`)
      .set('Authorization', `Bearer ${supervisorToken()}`)
      .send({ justification: '' });

    expect(res.status).toBe(422);
  });

  it('cannot resolve an already-resolved violation', async () => {
    const { violation } = await createViolation('MINOR');

    // Resolve once
    await request(app)
      .post(`/api/v1/violations/${violation.id}/resolve`)
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({});

    // Try to resolve again
    const res = await request(app)
      .post(`/api/v1/violations/${violation.id}/resolve`)
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({});

    expect(res.status).toBe(409);
  });
});

describe('Violation Listing and Filtering', () => {
  const inspectorToken = () => getToken(IDS.users.inspector, 'inspector');
  const officerToken = () => getToken(IDS.users.permit_officer, 'permit_officer');

  it('permit_officer can list violations', async () => {
    const res = await request(app)
      .get('/api/v1/violations')
      .set('Authorization', `Bearer ${officerToken()}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.violations)).toBe(true);
    expect(typeof res.body.data.total).toBe('number');
  });

  it('can filter violations by severity', async () => {
    const res = await request(app)
      .get('/api/v1/violations?severity=CRITICAL')
      .set('Authorization', `Bearer ${officerToken()}`);

    expect(res.status).toBe(200);
    const allCritical = res.body.data.violations.every((v) => v.severity === 'CRITICAL');
    expect(allCritical).toBe(true);
  });

  it('can filter violations by resolution_status', async () => {
    const res = await request(app)
      .get('/api/v1/violations?resolution_status=OPEN')
      .set('Authorization', `Bearer ${officerToken()}`);

    expect(res.status).toBe(200);
    const allOpen = res.body.data.violations.every((v) => v.resolution_status === 'OPEN');
    expect(allOpen).toBe(true);
  });

  it('inspector cannot list all violations (wrong role)', async () => {
    const res = await request(app)
      .get('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken()}`);

    expect(res.status).toBe(403);
  });

  it('can get violation detail by ID', async () => {
    const permit = await createPermit();
    const createRes = await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken()}`)
      .send({
        permit_id: permit.id,
        violation_category: 'DOCUMENTATION',
        severity: 'MINOR',
        description: 'Detail test violation.',
      });

    const violationId = createRes.body.data.violation.id;
    const detailRes = await request(app)
      .get(`/api/v1/violations/${violationId}`)
      .set('Authorization', `Bearer ${officerToken()}`);

    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.violation.id).toBe(violationId);
    expect(detailRes.body.data.violation.fine).toBeDefined();
  });

  it('returns 404 for non-existent violation', async () => {
    const res = await request(app)
      .get('/api/v1/violations/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${officerToken()}`);

    expect(res.status).toBe(404);
  });
});

describe('Contractor Compliance Score After Violations', () => {
  it('CRITICAL violation decrements contractor score by 30', async () => {
    const applicantToken = getToken(IDS.users.applicant, 'applicant');
    const inspectorToken = getToken(IDS.users.inspector, 'inspector');

    const contractor = await Contractor.findByPk(IDS.contractors.valid);
    const initialScore = contractor.compliance_score;

    const permitRes = await request(app)
      .post('/api/v1/permits')
      .set('Authorization', `Bearer ${applicantToken}`)
      .send({
        permit_type_id: IDS.permitTypes.bc,
        site_address: 'Score Decrement Test',
        project_description: 'Score test',
        declared_valuation: 200000,
        contractor_id: IDS.contractors.valid,
      });

    await request(app)
      .post('/api/v1/violations')
      .set('Authorization', `Bearer ${inspectorToken}`)
      .send({
        permit_id: permitRes.body.data.permit.id,
        violation_category: 'STRUCTURAL_DEVIATION',
        severity: 'CRITICAL',
        description: 'Critical structural violation.',
      });

    await contractor.reload();
    expect(contractor.compliance_score).toBe(Math.max(0, initialScore - 30));
  });

  it('contractor is flagged HIGH_RISK when score drops below 40', async () => {
    // high_risk contractor already has score 30
    const contractor = await Contractor.findByPk(IDS.contractors.high_risk);
    expect(contractor.compliance_score).toBeLessThan(40);
    expect(contractor.risk_flag).toBe('HIGH_RISK');
  });
});

// @staged 2026-04-07
