'use strict';

const { Contractor, Permit } = require('../models');
const { AppError } = require('../middleware/error.middleware');

/**
 * Registers a new contractor.
 */
async function registerContractor(data) {
  const {
    company_name,
    registration_number,
    licence_category,
    licence_expiry,
    contact_email,
    contact_phone,
    contact_address,
  } = data;

  const existing = await Contractor.findOne({ where: { registration_number } });
  if (existing) {
    throw new AppError(`Contractor with registration number "${registration_number}" already exists.`, 409);
  }

  const contractor = await Contractor.create({
    company_name,
    registration_number,
    licence_category,
    licence_expiry,
    contact_email,
    contact_phone,
    contact_address,
    compliance_score: 100,
    risk_flag: 'NORMAL',
  });

  return contractor;
}

/**
 * Lists all contractors with optional filters.
 */
async function listContractors(filters = {}) {
  const where = {};

  if (filters.risk_flag) {
    where.risk_flag = filters.risk_flag;
  }

  const { rows, count } = await Contractor.findAndCountAll({
    where,
    order: [['company_name', 'ASC']],
    limit: filters.limit || 50,
    offset: filters.offset || 0,
  });

  return { contractors: rows, total: count };
}

/**
 * Gets contractor profile including compliance info and permit history count.
 */
async function getContractorById(contractorId) {
  const contractor = await Contractor.findByPk(contractorId, {
    include: [
      {
        model: Permit,
        as: 'permits',
        attributes: ['id', 'permit_number', 'status', 'created_at'],
        limit: 10,
        order: [['created_at', 'DESC']],
      },
    ],
  });

  if (!contractor) {
    throw new AppError('Contractor not found.', 404);
  }

  return contractor;
}

/**
 * Updates a contractor record.
 */
async function updateContractor(contractorId, data) {
  const contractor = await Contractor.findByPk(contractorId);
  if (!contractor) {
    throw new AppError('Contractor not found.', 404);
  }

  const allowedFields = [
    'company_name',
    'licence_category',
    'licence_expiry',
    'contact_email',
    'contact_phone',
    'contact_address',
  ];

  const updates = {};
  for (const field of allowedFields) {
    if (data[field] !== undefined) {
      updates[field] = data[field];
    }
  }

  await contractor.update(updates);

  return contractor.reload();
}

/**
 * Checks if a contractor's licence is currently valid.
 * @param {string} contractorId
 * @returns {Promise<boolean>}
 */
async function isLicenceValid(contractorId) {
  const contractor = await Contractor.findByPk(contractorId);
  if (!contractor) {
    return false;
  }

  const today = new Date();
  const expiry = new Date(contractor.licence_expiry);
  return expiry >= today;
}

module.exports = {
  registerContractor,
  listContractors,
  getContractorById,
  updateContractor,
  isLicenceValid,
};

// @staged 2026-01-05
