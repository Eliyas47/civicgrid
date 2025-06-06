'use strict';

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { AppError } = require('../middleware/error.middleware');

const SALT_ROUNDS = 12;

/**
 * Registers a new user account.
 * @param {object} data - { full_name, email, password, role, phone_number }
 * @returns {Promise<{user: object, token: string}>}
 */
async function register(data) {
  const { full_name, email, password, role = 'applicant', phone_number } = data;

  const existing = await User.findOne({ where: { email: email.toLowerCase() } });
  if (existing) {
    throw new AppError('An account with this email address already exists.', 409);
  }

  const password_hash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await User.create({
    full_name,
    email: email.toLowerCase(),
    password_hash,
    role,
    phone_number,
  });

  const token = signToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Authenticates a user and returns a JWT.
 * @param {string} email
 * @param {string} password
 * @returns {Promise<{user: object, token: string}>}
 */
async function login(email, password) {
  const user = await User.findOne({ where: { email: email.toLowerCase() } });

  if (!user || !user.is_active) {
    throw new AppError('Invalid credentials.', 401);
  }

  const passwordValid = await bcrypt.compare(password, user.password_hash);
  if (!passwordValid) {
    throw new AppError('Invalid credentials.', 401);
  }

  await user.update({ last_login_at: new Date() });

  const token = signToken(user);

  return {
    user: sanitizeUser(user),
    token,
  };
}

/**
 * Returns the current authenticated user's profile.
 * @param {string} userId
 * @returns {Promise<object>}
 */
async function getProfile(userId) {
  const user = await User.findByPk(userId, {
    attributes: { exclude: ['password_hash'] },
  });

  if (!user) {
    throw new AppError('User not found.', 404);
  }

  return user;
}

/**
 * Signs a JWT for a user.
 * @param {object} user - Sequelize User instance
 * @returns {string}
 */
function signToken(user) {
  const payload = {
    id: user.id,
    email: user.email,
    role: user.role,
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    issuer: 'civicgrid',
    subject: user.id,
  });
}

/**
 * Strips sensitive fields from a user object.
 * @param {object} user
 * @returns {object}
 */
function sanitizeUser(user) {
  const { password_hash: _ph, ...safe } = user.toJSON ? user.toJSON() : user;
  return safe;
}

module.exports = { register, login, getProfile, signToken, sanitizeUser };

// @staged 2025-06-06
