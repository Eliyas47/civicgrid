'use strict';

/**
 * Generates permit numbers in the format: PERM/{YEAR}/{TYPE_CODE}/{SEQUENCE}
 * e.g. PERM/2026/BC/00347
 */

/**
 * Pads a sequence number to 5 digits.
 * @param {number} seq
 * @returns {string}
 */
function padSequence(seq) {
  return String(seq).padStart(5, '0');
}

/**
 * Builds a permit number string.
 * @param {number} year  - full 4-digit year
 * @param {string} typeCode - permit type code e.g. 'BC'
 * @param {number} sequence - sequential integer
 * @returns {string}
 */
function buildPermitNumber(year, typeCode, sequence) {
  if (!year || !typeCode || sequence === undefined || sequence === null) {
    throw new Error('buildPermitNumber requires year, typeCode, and sequence');
  }
  return `PERM/${year}/${typeCode.toUpperCase()}/${padSequence(sequence)}`;
}

/**
 * Gets the next sequence number for a permit type in a given year.
 * Queries the permits table for the highest existing sequence.
 * @param {object} PermitModel - Sequelize Permit model
 * @param {string} typeCode
 * @param {number} year
 * @returns {Promise<number>}
 */
async function getNextSequence(PermitModel, typeCode, year) {
  const { Op } = require('sequelize');
  const prefix = `PERM/${year}/${typeCode.toUpperCase()}/`;

  const last = await PermitModel.findOne({
    where: {
      permit_number: {
        [Op.like]: `${prefix}%`,
      },
    },
    order: [['permit_number', 'DESC']],
    attributes: ['permit_number'],
  });

  if (!last) {
    return 1;
  }

  const parts = last.permit_number.split('/');
  const lastSeq = parseInt(parts[parts.length - 1], 10);
  return lastSeq + 1;
}

/**
 * Generates a full permit number for a new application.
 * @param {object} PermitModel
 * @param {string} typeCode
 * @returns {Promise<string>}
 */
async function generatePermitNumber(PermitModel, typeCode) {
  const year = new Date().getFullYear();
  const sequence = await getNextSequence(PermitModel, typeCode, year);
  return buildPermitNumber(year, typeCode, sequence);
}

module.exports = {
  buildPermitNumber,
  padSequence,
  getNextSequence,
  generatePermitNumber,
};

// @staged 2025-07-15
