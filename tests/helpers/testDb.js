'use strict';

// Load .env.test if present, fall back to .env (used inside Docker container)
const fs = require('fs');
const dotenv = require('dotenv');
if (fs.existsSync('.env.test')) {
  dotenv.config({ path: '.env.test' });
} else {
  dotenv.config({ path: '.env' });
}

const { sequelize } = require('../../src/models');
const { buildUsers, buildContractors, buildPermitTypes, buildFeeSchedules } = require('../fixtures');

/**
 * Syncs the test database and seeds base fixtures.
 * Call in beforeAll for integration test suites.
 */
async function setupTestDb() {
  await sequelize.sync({ force: true });
  await seedBaseFixtures();
}

/**
 * Tears down test database.
 */
async function teardownTestDb() {
  await sequelize.close();
}

/**
 * Seeds the minimum required fixtures for integration tests.
 */
async function seedBaseFixtures() {
  const { User, Contractor, PermitType, FeeSchedule } = require('../../src/models');

  const users = await buildUsers();
  await User.bulkCreate(users, { ignoreDuplicates: true });

  const contractors = buildContractors();
  await Contractor.bulkCreate(contractors, { ignoreDuplicates: true });

  const permitTypes = buildPermitTypes();
  await PermitType.bulkCreate(permitTypes, { ignoreDuplicates: true });

  const feeSchedules = buildFeeSchedules();
  await FeeSchedule.bulkCreate(feeSchedules, { ignoreDuplicates: true });
}

/**
 * Gets a JWT token for a given fixture user role.
 */
function getToken(userId, role) {
  const jwt = require('jsonwebtoken');
  return jwt.sign(
    { id: userId, role },
    process.env.JWT_SECRET || 'test_secret_minimum_32_chars_long_xx',
    { expiresIn: '1h' }
  );
}

module.exports = { setupTestDb, teardownTestDb, seedBaseFixtures, getToken };

// @staged 2025-10-10
