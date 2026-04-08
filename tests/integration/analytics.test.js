'use strict';

require('dotenv').config({ path: '.env.test' });

const request = require('supertest');
const { createApp } = require('../../src/app');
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

describe('Analytics Endpoints', () => {
  const supervisorToken = () => getToken(IDS.users.supervisor, 'supervisor');
  const adminToken = () => getToken(IDS.users.admin, 'admin');
  const applicantToken = () => getToken(IDS.users.applicant, 'applicant');

  describe('GET /analytics/permits', () => {
    it('supervisor can get permit throughput report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/permits')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.report).toBeDefined();
      expect(typeof res.body.data.report.submitted).toBe('number');
      expect(typeof res.body.data.report.issued).toBe('number');
    });

    it('admin can access permit throughput report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/permits')
        .set('Authorization', `Bearer ${adminToken()}`);

      expect(res.status).toBe(200);
    });

    it('applicant cannot access analytics endpoints', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/permits')
        .set('Authorization', `Bearer ${applicantToken()}`);

      expect(res.status).toBe(403);
    });

    it('accepts date range filters', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/permits?date_from=2026-01-01&date_to=2026-12-31')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.report.submitted).toBeGreaterThanOrEqual(0);
    });
  });

  describe('GET /analytics/stages', () => {
    it('returns stage bottleneck report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/stages')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.report)).toBe(true);
    });
  });

  describe('GET /analytics/violations', () => {
    it('returns violation frequency report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/violations')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.report).toBeDefined();
      expect(typeof res.body.data.report.total).toBe('number');
      expect(typeof res.body.data.report.resolved).toBe('number');
    });

    it('accepts date filters', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/violations?date_from=2026-01-01')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
    });
  });

  describe('GET /analytics/fines', () => {
    it('returns fine revenue report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/fines')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(res.body.data.report).toBeDefined();
      expect(typeof res.body.data.report.total_fines).toBe('number');
      expect(typeof res.body.data.report.total_issued).toBe('number');
      expect(typeof res.body.data.report.total_collected).toBe('number');
    });
  });

  describe('GET /analytics/inspections', () => {
    it('returns inspection pass-rate report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/inspections')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.report)).toBe(true);
    });
  });

  describe('GET /analytics/officers', () => {
    it('returns officer workload report', async () => {
      const res = await request(app)
        .get('/api/v1/analytics/officers')
        .set('Authorization', `Bearer ${supervisorToken()}`);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data.report)).toBe(true);
    });
  });
});

describe('Permit Types Endpoints', () => {
  const applicantToken = () => getToken(IDS.users.applicant, 'applicant');
  const adminToken = () => getToken(IDS.users.admin, 'admin');

  it('lists all active permit types', async () => {
    const res = await request(app)
      .get('/api/v1/permit-types')
      .set('Authorization', `Bearer ${applicantToken()}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.permit_types)).toBe(true);
    expect(res.body.data.permit_types.length).toBeGreaterThanOrEqual(2);
  });

  it('gets permit type detail with fee schedules', async () => {
    const res = await request(app)
      .get(`/api/v1/permit-types/${IDS.permitTypes.bc}`)
      .set('Authorization', `Bearer ${applicantToken()}`);

    expect(res.status).toBe(200);
    expect(res.body.data.permit_type.type_code).toBe('BC');
    expect(Array.isArray(res.body.data.permit_type.fee_schedules)).toBe(true);
    expect(res.body.data.permit_type.fee_schedules.length).toBe(4);
  });

  it('returns 404 for unknown permit type', async () => {
    const res = await request(app)
      .get('/api/v1/permit-types/00000000-0000-0000-0000-000000000000')
      .set('Authorization', `Bearer ${applicantToken()}`);

    expect(res.status).toBe(404);
  });

  it('admin can create a new permit type', async () => {
    const res = await request(app)
      .post('/api/v1/permit-types')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({
        type_code: 'TEST_PT',
        name: 'Test Permit Type',
        validity_days: 180,
        stage_sequence: ['DOCUMENT_REVIEW', 'TECHNICAL_ASSESSMENT'],
        inspection_chain: [],
        sla_targets: { DOCUMENT_REVIEW: 3, TECHNICAL_ASSESSMENT: 5 },
        document_checklist: {},
        surcharge_rules: [],
      });

    expect(res.status).toBe(201);
    expect(res.body.data.permit_type.type_code).toBe('TEST_PT');
  });

  it('non-admin cannot create permit type', async () => {
    const res = await request(app)
      .post('/api/v1/permit-types')
      .set('Authorization', `Bearer ${applicantToken()}`)
      .send({
        type_code: 'UNAUTH',
        name: 'Unauthorised',
        validity_days: 180,
        stage_sequence: [],
        inspection_chain: [],
        sla_targets: {},
        document_checklist: {},
        surcharge_rules: [],
      });

    expect(res.status).toBe(403);
  });
});

describe('Contractor Endpoints', () => {
  const adminToken = () => getToken(IDS.users.admin, 'admin');
  const applicantToken = () => getToken(IDS.users.applicant, 'applicant');

  it('lists contractors with pagination', async () => {
    const res = await request(app)
      .get('/api/v1/contractors?limit=10&offset=0')
      .set('Authorization', `Bearer ${applicantToken()}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.contractors)).toBe(true);
    expect(typeof res.body.data.total).toBe('number');
  });

  it('can filter contractors by risk_flag', async () => {
    const res = await request(app)
      .get('/api/v1/contractors?risk_flag=HIGH_RISK')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.status).toBe(200);
    const allHighRisk = res.body.data.contractors.every((c) => c.risk_flag === 'HIGH_RISK');
    expect(allHighRisk).toBe(true);
  });

  it('admin can update contractor details', async () => {
    const future = new Date();
    future.setFullYear(future.getFullYear() + 3);

    const res = await request(app)
      .put(`/api/v1/contractors/${IDS.contractors.valid}`)
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({
        licence_expiry: future.toISOString().split('T')[0],
        contact_phone: '+251911000001',
      });

    expect(res.status).toBe(200);
    expect(res.body.data.contractor.contact_phone).toBe('+251911000001');
  });
});

describe('Notifications Polling Endpoint', () => {
  it('authenticated user can poll pending notifications', async () => {
    const res = await request(app)
      .get('/api/v1/notifications/pending')
      .set('Authorization', `Bearer ${getToken(IDS.users.admin, 'admin')}`);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.notifications)).toBe(true);
  });

  it('unauthenticated request returns 401', async () => {
    const res = await request(app).get('/api/v1/notifications/pending');
    expect(res.status).toBe(401);
  });
});

describe('Reconciliation Report', () => {
  it('supervisor can get fine reconciliation report', async () => {
    const res = await request(app)
      .get('/api/v1/fines/reconciliation?date_from=2026-01-01&date_to=2026-12-31')
      .set('Authorization', `Bearer ${getToken(IDS.users.supervisor, 'supervisor')}`);

    expect(res.status).toBe(200);
    expect(res.body.data.report.date_from).toBe('2026-01-01');
    expect(typeof res.body.data.report.fines_issued).toBe('number');
    expect(typeof res.body.data.report.total_outstanding).toBe('number');
  });
});

// @staged 2026-04-08
