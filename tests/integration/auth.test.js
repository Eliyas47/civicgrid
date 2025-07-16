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

describe('Auth Endpoints', () => {
  describe('POST /api/v1/auth/register', () => {
    it('registers a new user and returns token', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          full_name: 'Test User',
          email: 'newuser_unique@civicgrid.test',
          password: 'Password123!',
          role: 'applicant',
        });

      expect(res.status).toBe(201);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.email).toBe('newuser_unique@civicgrid.test');
      expect(res.body.data.user.password_hash).toBeUndefined();
    });

    it('rejects duplicate email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          full_name: 'Duplicate',
          email: 'abebe@civicgrid.test', // already exists in fixtures
          password: 'Password123!',
        });

      expect(res.status).toBe(409);
    });

    it('rejects short password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          full_name: 'Short Pass',
          email: 'shortpass@civicgrid.test',
          password: '123',
        });

      expect(res.status).toBe(422);
    });

    it('rejects invalid email format', async () => {
      const res = await request(app)
        .post('/api/v1/auth/register')
        .send({
          full_name: 'Bad Email',
          email: 'not-an-email',
          password: 'Password123!',
        });

      expect(res.status).toBe(422);
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('authenticates and returns a JWT', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'abebe@civicgrid.test', password: 'Password123!' });

      expect(res.status).toBe(200);
      expect(res.body.data.token).toBeDefined();
      expect(res.body.data.user.role).toBe('applicant');
    });

    it('rejects wrong password', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'abebe@civicgrid.test', password: 'WrongPassword!' });

      expect(res.status).toBe(401);
    });

    it('rejects non-existent email', async () => {
      const res = await request(app)
        .post('/api/v1/auth/login')
        .send({ email: 'nobody@civicgrid.test', password: 'Password123!' });

      expect(res.status).toBe(401);
    });
  });

  describe('GET /api/v1/auth/me', () => {
    it('returns profile for authenticated user', async () => {
      const token = getToken(IDS.users.applicant, 'applicant');

      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.user.id).toBe(IDS.users.applicant);
    });

    it('returns 401 without token', async () => {
      const res = await request(app).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns 401 with invalid token', async () => {
      const res = await request(app)
        .get('/api/v1/auth/me')
        .set('Authorization', 'Bearer invalid.token.here');
      expect(res.status).toBe(401);
    });
  });

  describe('Health Check', () => {
    it('GET /health returns ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body.status).toBe('ok');
    });
  });
});

// @staged 2025-07-16
