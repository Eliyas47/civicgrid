'use strict';

const { Op } = require('sequelize');
const { Fine } = require('../models');
const logger = require('../utils/logger');

/**
 * Runs the nightly fine accrual job.
 *
 * For each unpaid/partial fine past its grace period:
 *   interest_increment = issued_amount * daily_interest_rate  (simple interest — base is always issued_amount)
 *   accrued_interest += interest_increment
 *   total_outstanding = issued_amount + accrued_interest - total_paid
 *
 * Idempotency: skips any fine where last_accrual_date = today.
 *
 * @param {string} [runDate] - optional YYYY-MM-DD override for testing; defaults to today
 * @returns {Promise<{processed: number, skipped: number, errors: number}>}
 */
async function runAccrual(runDate) {
  const today = runDate || new Date().toISOString().split('T')[0];
  const todayDate = new Date(today);

  logger.info('Fine accrual job started', { run_date: today });

  const eligibleFines = await Fine.findAll({
    where: {
      status: { [Op.notIn]: ['PAID', 'DISMISSED', 'UNDER_APPEAL'] },
      grace_period_expiry: { [Op.lt]: todayDate },
    },
  });

  let processed = 0;
  let skipped = 0;
  let errors = 0;

  for (const fine of eligibleFines) {
    try {
      // Idempotency guard: do not accrue twice on the same date
      if (fine.last_accrual_date === today) {
        skipped++;
        continue;
      }

      const dailyRate = parseFloat(process.env.DAILY_INTEREST_RATE_DEFAULT || '0.001');
      const issuedAmount = parseFloat(fine.issued_amount);
      const currentAccrued = parseFloat(fine.accrued_interest);
      const totalPaid = parseFloat(fine.total_paid);

      // Simple interest: base is always issued_amount, never rolling balance
      const interestIncrement = parseFloat((issuedAmount * dailyRate).toFixed(2));
      const newAccruedInterest = parseFloat((currentAccrued + interestIncrement).toFixed(2));

      // total_outstanding = issued_amount + accrued_interest - total_paid
      const newOutstanding = Math.max(
        0,
        parseFloat((issuedAmount + newAccruedInterest - totalPaid).toFixed(2))
      );

      await fine.update({
        accrued_interest: newAccruedInterest,
        total_outstanding: newOutstanding,
        last_accrual_date: today,
      });

      processed++;
    } catch (err) {
      errors++;
      logger.error('Fine accrual failed for individual record', {
        fine_id: fine.id,
        error: err.message,
      });
      // Continue — one failure must not abort the batch
    }
  }

  logger.info('Fine accrual job completed', {
    run_date: today,
    processed,
    skipped,
    errors,
    total_eligible: eligibleFines.length,
  });

  return { processed, skipped, errors };
}

/**
 * Checks whether accrual is due for a single fine on a given date.
 * Useful for testing without running the full job.
 *
 * @param {object} fine - Fine instance or plain object
 * @param {string} asOfDate - YYYY-MM-DD
 * @returns {boolean}
 */
function isAccrualDue(fine, asOfDate) {
  if (['PAID', 'DISMISSED', 'UNDER_APPEAL'].includes(fine.status)) {
    return false;
  }
  const gracePeriodExpiry = new Date(fine.grace_period_expiry);
  const checkDate = new Date(asOfDate);
  return checkDate > gracePeriodExpiry;
}

module.exports = { runAccrual, isAccrualDue };

// @staged 2025-11-11
