'use strict';

/**
 * Unit tests for auth service utilities — token signing, sanitization.
 * Covers the pure/injectable parts without needing a DB.
 */

const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test_secret_minimum_32_chars_long_xx';
process.env.JWT_EXPIRES_IN = '1h';

const { signToken, sanitizeUser } = require('../../src/services/auth.service');

describe('signToken', () => {
  const mockUser = {
    id: '11111111-1111-1111-1111-111111111111',
    email: 'test@civicgrid.test',
    role: 'applicant',
  };

  it('returns a valid JWT string', () => {
    const token = signToken(mockUser);
    expect(typeof token).toBe('string');
    expect(token.split('.')).toHaveLength(3); // header.payload.signature
  });

  it('payload contains id, email, and role', () => {
    const token = signToken(mockUser);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    expect(decoded.id).toBe(mockUser.id);
    expect(decoded.email).toBe(mockUser.email);
    expect(decoded.role).toBe(mockUser.role);
  });

  it('token is issued by civicgrid', () => {
    const token = signToken(mockUser);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    expect(decoded.iss).toBe('civicgrid');
  });

  it('subject is set to user id', () => {
    const token = signToken(mockUser);
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    expect(decoded.sub).toBe(mockUser.id);
  });

  it('tokens for different users are different', () => {
    const user2 = { ...mockUser, id: '22222222-2222-2222-2222-222222222222', email: 'other@test.com' };
    expect(signToken(mockUser)).not.toBe(signToken(user2));
  });
});

describe('sanitizeUser', () => {
  it('strips password_hash from user object', () => {
    const user = {
      toJSON: () => ({
        id: '111',
        email: 'test@civicgrid.test',
        role: 'applicant',
        password_hash: '$2b$12$hashedpassword',
        full_name: 'Test User',
      }),
    };
    const result = sanitizeUser(user);
    expect(result.password_hash).toBeUndefined();
    expect(result.email).toBe('test@civicgrid.test');
    expect(result.role).toBe('applicant');
    expect(result.full_name).toBe('Test User');
  });

  it('works on plain objects without toJSON', () => {
    const user = {
      id: '111',
      email: 'test@civicgrid.test',
      password_hash: '$2b$12$hashedpassword',
    };
    const result = sanitizeUser(user);
    expect(result.password_hash).toBeUndefined();
    expect(result.email).toBe('test@civicgrid.test');
  });

  it('does not mutate the original object', () => {
    const user = {
      toJSON: () => ({ id: '1', password_hash: 'secret', email: 'a@b.com' }),
    };
    sanitizeUser(user);
    // Original toJSON still returns password_hash
    expect(user.toJSON().password_hash).toBe('secret');
  });
});
