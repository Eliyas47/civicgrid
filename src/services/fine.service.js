'use strict';

const { sequelize, Fine, Violation, User } = require('../models');
const { AppError } = require('../middleware/error.middleware');
const notificationService = require('./notification.service');

/**
 * Gets all fines with optional filters.
 */
async function listFines(filters = {}) {
  const where = {};

  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.permit_id) {
    // Join through violation
    where['$violation.permit_id$'] = filters.permit_id;
  }

  const { rows, count } = await Fine.findAndCountAll({
    where,
    include: [
      {
        model: Violation,
        as: 'violation',
        include: [{ model: User, as: 'inspector', attributes: ['id', 'full_name'] }],
      },
    ],
    order: [['created_at', 'DESC']],
    limit: filters.limit || 50,
    offset: filters.offset || 0,
  });

  return { fines: rows, total: count };
}

/**
 * Gets fine detail by ID.
 */
async function getFineById(fineId) {
  const fine = await Fine.findByPk(fineId, {
    include: [
      {
        model: Violation,
        as: 'violation',
        include: [{ model: User, as: 'inspector', attributes: ['id', 'full_name', 'email'] }],
      },
    ],
  });

  if (!fine) {
    throw new AppError('Fine not found.', 404);
  }

  return fine;
}

/**
 * Records a payment against a fine.
 * Allocation order: accrued_interest first, then principal.
 * If total_paid >= total_outstanding, status is set to PAID.
 *
 * @param {string} fineId
 * @param {object} paymentData - { amount_paid, payment_reference, payment_channel, payment_date }
 * @param {string} payerId - user ID
 */
async function recordFinePayment(fineId, paymentData, payerId) {
  return sequelize.transaction(async (t) => {
    const fine = await Fine.findByPk(fineId, { transaction: t, lock: t.LOCK.UPDATE });

    if (!fine) {
      throw new AppError('Fine not found.', 404);
    }

    if (fine.status === 'PAID') {
      throw new AppError('This fine has already been paid in full.', 409);
    }

    if (fine.status === 'DISMISSED') {
      throw new AppError('This fine has been dismissed and requires no payment.', 409);
    }

    const amountPaid = parseFloat(paymentData.amount_paid);
    const currentPaid = parseFloat(fine.total_paid);
    const accruedInterest = parseFloat(fine.accrued_interest);
    const issuedAmount = parseFloat(fine.issued_amount);

    // Allocation: interest first, then principal
    const interestCleared = Math.min(amountPaid, accruedInterest);
    const principalCleared = amountPaid - interestCleared;

    const newTotalPaid = parseFloat((currentPaid + amountPaid).toFixed(2));
    const totalOwed = parseFloat((issuedAmount + accruedInterest).toFixed(2));

    // Clamp — cannot overpay
    const effectivePaid = Math.min(newTotalPaid, totalOwed);
    const newOutstanding = Math.max(0, parseFloat((totalOwed - effectivePaid).toFixed(2)));

    let newStatus = newOutstanding === 0 ? 'PAID' : 'PARTIAL';
    const paidInFullDate = newStatus === 'PAID' ? new Date().toISOString().split('T')[0] : null;

    await fine.update(
      {
        total_paid: effectivePaid,
        total_outstanding: newOutstanding,
        status: newStatus,
        paid_in_full_date: paidInFullDate,
      },
      { transaction: t }
    );

    // Notify
    const violation = await Violation.findByPk(fine.violation_id, { transaction: t });
    if (violation && violation.permit_id) {
      const { Permit } = require('../models');
      const permit = await Permit.findByPk(violation.permit_id, { transaction: t });
      if (permit) {
        await notificationService.emit({
          recipientId: permit.applicant_id,
          recipientType: 'applicant',
          eventType: newStatus === 'PAID' ? 'FINE_PAID' : 'FINE_PARTIALLY_PAID',
          referenceId: fine.id,
          payload: {
            amount_paid: amountPaid,
            interest_cleared: interestCleared,
            principal_cleared: principalCleared,
            new_outstanding: newOutstanding,
          },
        });
      }
    }

    return fine.reload({ transaction: t });
  });
}

/**
 * Reconciliation report for a date range.
 * @param {string} dateFrom - YYYY-MM-DD
 * @param {string} dateTo - YYYY-MM-DD
 */
async function getReconciliationReport(dateFrom, dateTo) {
  const { Op, fn, col, literal } = require('sequelize');

  const fines = await Fine.findAll({
    where: {
      created_at: {
        [Op.between]: [new Date(dateFrom), new Date(dateTo + 'T23:59:59')],
      },
    },
    attributes: ['id', 'issued_amount', 'total_paid', 'accrued_interest', 'total_outstanding', 'status'],
  });

  const totalIssued = fines.reduce((sum, f) => sum + parseFloat(f.issued_amount), 0);
  const totalCollected = fines.reduce((sum, f) => sum + parseFloat(f.total_paid), 0);
  const totalOutstanding = fines.reduce((sum, f) => sum + parseFloat(f.total_outstanding), 0);
  const totalInterest = fines.reduce((sum, f) => sum + parseFloat(f.accrued_interest), 0);
  const underAppeal = fines.filter((f) => f.status === 'UNDER_APPEAL').length;
  const paid = fines.filter((f) => f.status === 'PAID').length;
  const dismissed = fines.filter((f) => f.status === 'DISMISSED').length;

  return {
    date_from: dateFrom,
    date_to: dateTo,
    fines_issued: fines.length,
    fines_paid: paid,
    fines_dismissed: dismissed,
    fines_under_appeal: underAppeal,
    total_issued: parseFloat(totalIssued.toFixed(2)),
    total_collected: parseFloat(totalCollected.toFixed(2)),
    total_outstanding: parseFloat(totalOutstanding.toFixed(2)),
    total_interest_accrued: parseFloat(totalInterest.toFixed(2)),
  };
}

module.exports = {
  listFines,
  getFineById,
  recordFinePayment,
  getReconciliationReport,
};

// @staged 2025-11-10
