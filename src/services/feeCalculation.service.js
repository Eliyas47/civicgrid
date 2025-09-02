'use strict';

const { FeeSchedule, PermitFee, FeePayment, PermitType } = require('../models');
const { AppError } = require('../middleware/error.middleware');

/**
 * Finds the applicable fee bracket for a given valuation.
 * Uses >= on lower_bound (correct boundary: valuation exactly on boundary uses higher bracket).
 *
 * @param {object[]} brackets - sorted array of fee schedule records
 * @param {number} valuation
 * @returns {object} the matching bracket
 */
function findBracket(brackets, valuation) {
  if (!brackets || brackets.length === 0) {
    throw new AppError('No fee schedule brackets defined for this permit type.', 500);
  }

  // Sort ascending by lower_bound
  const sorted = [...brackets].sort(
    (a, b) => parseFloat(a.lower_bound) - parseFloat(b.lower_bound)
  );

  let selected = sorted[0];

  for (const bracket of sorted) {
    const lower = parseFloat(bracket.lower_bound);
    if (valuation >= lower) {
      selected = bracket;
    }
  }

  return selected;
}

/**
 * Applies surcharge rules to a base fee.
 * Additive surcharges are applied first, then multiplicative.
 *
 * @param {number} baseFee
 * @param {object[]} surchargeRules - from permit_type.surcharge_rules
 * @param {object} context - application context for condition evaluation
 * @returns {{ fee: number, applied: object[] }}
 */
function applySurcharges(baseFee, surchargeRules, context = {}) {
  const applied = [];
  let fee = baseFee;

  if (!surchargeRules || surchargeRules.length === 0) {
    return { fee, applied };
  }

  // Step 1: Apply all additive surcharges first
  for (const rule of surchargeRules) {
    if (rule.type !== 'additive') {
      continue;
    }
    if (evaluateCondition(rule.condition, context)) {
      const amount = parseFloat(rule.amount);
      fee += amount;
      applied.push({ rule: rule.condition, type: 'additive', amount, contribution: amount });
    }
  }

  // Step 2: Apply all multiplicative surcharges after additive
  for (const rule of surchargeRules) {
    if (rule.type !== 'multiplicative') {
      continue;
    }
    if (evaluateCondition(rule.condition, context)) {
      const factor = parseFloat(rule.factor || rule.amount);
      const contribution = fee * (factor - 1);
      fee = fee * factor;
      applied.push({
        rule: rule.condition,
        type: 'multiplicative',
        factor,
        contribution: parseFloat(contribution.toFixed(2)),
      });
    }
  }

  return { fee, applied };
}

/**
 * Evaluates a simple condition string against a context object.
 * Supports: "key = value", "key > number", "key < number"
 * @param {string} condition
 * @param {object} context
 * @returns {boolean}
 */
function evaluateCondition(condition, context) {
  if (!condition) {
    return false;
  }

  // e.g. "is_heritage_zone = true"
  const eqMatch = condition.match(/^(\w+)\s*=\s*(.+)$/);
  if (eqMatch) {
    const [, key, val] = eqMatch;
    const contextVal = context[key];
    const condVal = val.trim();
    if (condVal === 'true') {
      return contextVal === true || contextVal === 'true';
    }
    if (condVal === 'false') {
      return contextVal === false || contextVal === 'false';
    }
    return String(contextVal) === condVal;
  }

  // e.g. "storeys > 4"
  const gtMatch = condition.match(/^(\w+)\s*>\s*(\d+\.?\d*)$/);
  if (gtMatch) {
    const [, key, val] = gtMatch;
    return parseFloat(context[key]) > parseFloat(val);
  }

  // e.g. "storeys < 10"
  const ltMatch = condition.match(/^(\w+)\s*<\s*(\d+\.?\d*)$/);
  if (ltMatch) {
    const [, key, val] = ltMatch;
    return parseFloat(context[key]) < parseFloat(val);
  }

  return false;
}

/**
 * Computes the full permit fee for an application.
 *
 * @param {string} permitTypeId
 * @param {number} declaredValuation
 * @param {object} [surchargeContext] - key/value pairs for surcharge condition evaluation
 * @returns {Promise<object>} fee calculation result with log
 */
async function computeFee(permitTypeId, declaredValuation, surchargeContext = {}) {
  const permitType = await PermitType.findByPk(permitTypeId);
  if (!permitType) {
    throw new AppError('Permit type not found.', 404);
  }

  const brackets = await FeeSchedule.findAll({
    where: { permit_type_id: permitTypeId },
    order: [['lower_bound', 'ASC']],
  });

  const bracket = findBracket(brackets, declaredValuation);

  const lowerBound = parseFloat(bracket.lower_bound);
  const baseAmount = parseFloat(bracket.base_amount);
  const ratePerUnit = parseFloat(bracket.rate_per_unit);

  const baseFee = baseAmount + (declaredValuation - lowerBound) * ratePerUnit;

  const { fee: feeAfterSurcharges, applied: surchargesApplied } = applySurcharges(
    baseFee,
    permitType.surcharge_rules || [],
    surchargeContext
  );

  const calculationLog = {
    declared_valuation: declaredValuation,
    bracket_id: bracket.id,
    bracket_lower: lowerBound,
    bracket_upper: bracket.upper_bound,
    base_amount: baseAmount,
    rate_per_unit: ratePerUnit,
    base_fee: parseFloat(baseFee.toFixed(2)),
    surcharges_applied: surchargesApplied,
    fee_after_surcharges: parseFloat(feeAfterSurcharges.toFixed(2)),
    exemption_rate: 0,
    final_fee: parseFloat(feeAfterSurcharges.toFixed(2)),
  };

  return {
    issued_amount: parseFloat(feeAfterSurcharges.toFixed(2)),
    surcharges_applied: surchargesApplied,
    exemption_rate: 0,
    final_amount: parseFloat(feeAfterSurcharges.toFixed(2)),
    outstanding_balance: parseFloat(feeAfterSurcharges.toFixed(2)),
    calculation_log: calculationLog,
  };
}

/**
 * Creates a PermitFee record for a new permit application.
 * @param {string} permitId
 * @param {string} permitTypeId
 * @param {number} declaredValuation
 * @param {object} [surchargeContext]
 * @param {object} [transaction]
 * @returns {Promise<PermitFee>}
 */
async function createPermitFee(permitId, permitTypeId, declaredValuation, surchargeContext = {}, transaction = null) {
  const feeData = await computeFee(permitTypeId, declaredValuation, surchargeContext);

  const permitFee = await PermitFee.create(
    {
      permit_id: permitId,
      ...feeData,
    },
    { transaction }
  );

  return permitFee;
}

/**
 * Applies an exemption rate to an existing fee record.
 * @param {string} permitFeeId
 * @param {number} exemptionRate - 0 to 1
 * @param {string} approvedBy - user ID
 * @param {object} [transaction]
 * @returns {Promise<PermitFee>}
 */
async function applyExemption(permitFeeId, exemptionRate, approvedBy, transaction = null) {
  const permitFee = await PermitFee.findByPk(permitFeeId, { transaction });
  if (!permitFee) {
    throw new AppError('Fee record not found.', 404);
  }

  if (permitFee.payment_status === 'PAID') {
    throw new AppError('Cannot apply exemption to a fully paid fee.', 409);
  }

  const baseAmount = parseFloat(permitFee.issued_amount);
  const finalAmount = parseFloat((baseAmount * (1 - exemptionRate)).toFixed(2));
  const alreadyPaid = parseFloat(permitFee.total_paid);
  const outstanding = Math.max(0, parseFloat((finalAmount - alreadyPaid).toFixed(2)));

  const updatedLog = {
    ...permitFee.calculation_log,
    exemption_rate: exemptionRate,
    final_fee: finalAmount,
  };

  await permitFee.update(
    {
      exemption_rate: exemptionRate,
      final_amount: finalAmount,
      outstanding_balance: outstanding,
      exemption_status: 'APPROVED',
      exemption_approved_by: approvedBy,
      payment_status: outstanding === 0 ? 'PAID' : alreadyPaid > 0 ? 'PARTIAL' : 'UNPAID',
      calculation_log: updatedLog,
    },
    { transaction }
  );

  return permitFee.reload({ transaction });
}

/**
 * Records a fee payment and updates outstanding balance.
 * @param {string} permitId
 * @param {object} paymentData - { amount_paid, payment_reference, payment_channel, payment_date }
 * @param {string} recordedBy - user ID
 * @param {object} [transaction]
 * @returns {Promise<{permitFee: PermitFee, payment: FeePayment}>}
 */
async function recordFeePayment(permitId, paymentData, recordedBy, transaction = null) {
  const permitFee = await PermitFee.findOne({ where: { permit_id: permitId }, transaction });
  if (!permitFee) {
    throw new AppError('Fee record not found for this permit.', 404);
  }

  if (permitFee.payment_status === 'PAID') {
    throw new AppError('This permit fee has already been paid in full.', 409);
  }

  const amountPaid = parseFloat(paymentData.amount_paid);
  const currentPaid = parseFloat(permitFee.total_paid);
  const finalAmount = parseFloat(permitFee.final_amount);

  const newTotalPaid = parseFloat((currentPaid + amountPaid).toFixed(2));
  const newOutstanding = Math.max(0, parseFloat((finalAmount - newTotalPaid).toFixed(2)));

  let newStatus = 'PARTIAL';
  if (newOutstanding === 0) {
    newStatus = 'PAID';
  } else if (newTotalPaid === 0) {
    newStatus = 'UNPAID';
  }

  const payment = await FeePayment.create(
    {
      permit_fee_id: permitFee.id,
      amount_paid: amountPaid,
      payment_reference: paymentData.payment_reference,
      payment_channel: paymentData.payment_channel || 'BANK_TRANSFER',
      payment_date: paymentData.payment_date,
      recorded_by: recordedBy,
    },
    { transaction }
  );

  await permitFee.update(
    {
      total_paid: newTotalPaid,
      outstanding_balance: newOutstanding,
      payment_status: newStatus,
    },
    { transaction }
  );

  return { permitFee: await permitFee.reload({ transaction }), payment };
}

/**
 * Checks whether a permit's fee has been paid in full.
 * @param {string} permitId
 * @returns {Promise<boolean>}
 */
async function isFeeFullyPaid(permitId) {
  const permitFee = await PermitFee.findOne({ where: { permit_id: permitId } });
  if (!permitFee) {
    return false;
  }
  return permitFee.payment_status === 'PAID';
}

module.exports = {
  findBracket,
  applySurcharges,
  evaluateCondition,
  computeFee,
  createPermitFee,
  applyExemption,
  recordFeePayment,
  isFeeFullyPaid,
};

// @staged 2025-09-02
