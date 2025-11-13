'use strict';

const { sequelize, Appeal, Fine, Permit, User } = require('../models');
const { AppError } = require('../middleware/error.middleware');
const notificationService = require('./notification.service');

/**
 * Files an appeal for either a fine or a permit decision.
 * Validates eligibility window before accepting.
 *
 * @param {string} appellantId
 * @param {object} data - { appeal_type, reference_id, grounds }
 */
async function fileAppeal(appellantId, data) {
  const { appeal_type, reference_id, grounds } = data;

  return sequelize.transaction(async (t) => {
    const today = new Date();
    const todayDate = today.toISOString().split('T')[0];

    if (appeal_type === 'FINE') {
      const fine = await Fine.findByPk(reference_id, { transaction: t, lock: t.LOCK.UPDATE });
      if (!fine) {
        throw new AppError('Fine not found.', 404);
      }

      if (fine.status === 'PAID') {
        throw new AppError('Cannot appeal a fine that has been paid in full.', 409);
      }

      if (fine.status === 'DISMISSED') {
        throw new AppError('Cannot appeal a dismissed fine.', 409);
      }

      if (fine.status === 'UNDER_APPEAL') {
        throw new AppError('This fine already has an open appeal.', 409);
      }

      // Check appeal window: must be within appeal_window_days of fine.issued_date (created_at)
      // The window is measured from the fine's created_at (issued date), NOT from now
      const fineIssuedDate = new Date(fine.created_at);
      const appealWindowDays = 21; // default; could be per violation category
      const windowDeadline = new Date(fineIssuedDate);
      windowDeadline.setDate(windowDeadline.getDate() + appealWindowDays);

      if (today > windowDeadline) {
        throw new AppError(
          `Appeal window has closed. Fine appeals must be filed within ${appealWindowDays} days of issuance. Deadline was ${windowDeadline.toISOString().split('T')[0]}.`,
          422
        );
      }

      const deadlineDate = windowDeadline.toISOString().split('T')[0];

      const appeal = await Appeal.create(
        {
          appeal_type: 'FINE',
          reference_id,
          appellant_id: appellantId,
          filed_at: today,
          deadline_date: deadlineDate,
          grounds,
          status: 'OPEN',
        },
        { transaction: t }
      );

      // Suspend fine accrual
      await fine.update(
        {
          status: 'UNDER_APPEAL',
          appeal_suspension_start: todayDate,
        },
        { transaction: t }
      );

      await notificationService.emit({
        recipientId: appellantId,
        recipientType: 'applicant',
        eventType: 'APPEAL_FILED',
        referenceId: appeal.id,
        payload: { appeal_type: 'FINE', fine_id: reference_id },
      });

      return appeal;
    }

    if (appeal_type === 'PERMIT_DECISION') {
      const permit = await Permit.findByPk(reference_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (!permit) {
        throw new AppError('Permit not found.', 404);
      }

      // Only rejected permits can be appealed
      if (!permit.current_stage === 'DOCUMENT_REVIEW') {
        throw new AppError('Only rejected permit decisions can be appealed.', 409);
      }

      // Window: 14 days from last rejection
      const lastReject = await require('../models').PermitStageHistory.findOne({
        where: {
          permit_id: reference_id,
          to_stage: 'DOCUMENT_REVIEW',
        },
        order: [['created_at', 'DESC']],
        transaction: t,
      });

      if (!lastReject) {
        throw new AppError('No rejection record found for this permit.', 409);
      }

      const rejectionDate = new Date(lastReject.created_at);
      const windowDeadline = new Date(rejectionDate);
      windowDeadline.setDate(windowDeadline.getDate() + 14);

      if (today > windowDeadline) {
        throw new AppError(
          `Appeal window has closed. Permit decision appeals must be filed within 14 days of rejection. Deadline was ${windowDeadline.toISOString().split('T')[0]}.`,
          422
        );
      }

      const appeal = await Appeal.create(
        {
          appeal_type: 'PERMIT_DECISION',
          reference_id,
          appellant_id: appellantId,
          filed_at: today,
          deadline_date: windowDeadline.toISOString().split('T')[0],
          grounds,
          status: 'OPEN',
        },
        { transaction: t }
      );

      await notificationService.emit({
        recipientId: appellantId,
        recipientType: 'applicant',
        eventType: 'APPEAL_FILED',
        referenceId: appeal.id,
        payload: { appeal_type: 'PERMIT_DECISION', permit_id: reference_id },
      });

      return appeal;
    }

    throw new AppError('Invalid appeal type. Must be FINE or PERMIT_DECISION.', 422);
  });
}

/**
 * Lists appeals with filters.
 */
async function listAppeals(filters = {}) {
  const where = {};

  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.appeal_type) {
    where.appeal_type = filters.appeal_type;
  }
  if (filters.appellant_id) {
    where.appellant_id = filters.appellant_id;
  }

  const { rows, count } = await Appeal.findAndCountAll({
    where,
    include: [
      { model: User, as: 'appellant', attributes: ['id', 'full_name', 'email'] },
      { model: User, as: 'adjudicator', attributes: ['id', 'full_name'], required: false },
    ],
    order: [['filed_at', 'DESC']],
    limit: filters.limit || 50,
    offset: filters.offset || 0,
  });

  return { appeals: rows, total: count };
}

/**
 * Gets appeal detail.
 */
async function getAppealById(appealId) {
  const appeal = await Appeal.findByPk(appealId, {
    include: [
      { model: User, as: 'appellant', attributes: ['id', 'full_name', 'email', 'role'] },
      { model: User, as: 'adjudicator', attributes: ['id', 'full_name'], required: false },
    ],
  });

  if (!appeal) {
    throw new AppError('Appeal not found.', 404);
  }

  return appeal;
}

/**
 * Records adjudication outcome.
 * UPHELD: original decision stands, accrual resumes
 * REDUCED: fine reduced by amount or percentage
 * DISMISSED: fine waived
 *
 * @param {string} appealId
 * @param {string} adjudicatorId
 * @param {object} outcomeData - { outcome, outcome_notes, reduction_amount, reduction_percentage }
 */
async function adjudicate(appealId, adjudicatorId, outcomeData) {
  const { outcome, outcome_notes, reduction_amount, reduction_percentage } = outcomeData;

  const validOutcomes = ['UPHELD', 'REDUCED', 'DISMISSED'];
  if (!validOutcomes.includes(outcome)) {
    throw new AppError(`Invalid outcome. Must be one of: ${validOutcomes.join(', ')}.`, 422);
  }

  return sequelize.transaction(async (t) => {
    const appeal = await Appeal.findByPk(appealId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!appeal) {
      throw new AppError('Appeal not found.', 404);
    }

    if (appeal.status !== 'OPEN') {
      throw new AppError(`Cannot adjudicate an appeal in status: ${appeal.status}.`, 409);
    }

    // Adjudicator cannot be the original decision maker — guard at route level by role

    const now = new Date();

    await appeal.update(
      {
        status: 'DECIDED',
        adjudicator_id: adjudicatorId,
        outcome,
        reduction_amount: reduction_amount || null,
        reduction_percentage: reduction_percentage || null,
        outcome_notes: outcome_notes || null,
        decided_at: now,
      },
      { transaction: t }
    );

    if (appeal.appeal_type === 'FINE') {
      const fine = await Fine.findByPk(appeal.reference_id, {
        transaction: t,
        lock: t.LOCK.UPDATE,
      });

      if (fine) {
        if (outcome === 'DISMISSED') {
          await fine.update({ status: 'DISMISSED' }, { transaction: t });
        } else if (outcome === 'REDUCED') {
          // Calculate reduced amount
          let newIssuedAmount = parseFloat(fine.issued_amount);
          if (reduction_amount) {
            newIssuedAmount = Math.max(0, newIssuedAmount - parseFloat(reduction_amount));
          } else if (reduction_percentage) {
            newIssuedAmount = parseFloat(
              (newIssuedAmount * (1 - parseFloat(reduction_percentage) / 100)).toFixed(2)
            );
          }

          const totalPaid = parseFloat(fine.total_paid);
          const newOutstanding = Math.max(0, parseFloat((newIssuedAmount - totalPaid).toFixed(2)));

          // Resume accrual from post-adjudication balance (no retroactive interest)
          await fine.update(
            {
              issued_amount: newIssuedAmount,
              total_outstanding: newOutstanding,
              status: newOutstanding === 0 ? 'PAID' : 'UNPAID',
              appeal_suspension_start: null,
            },
            { transaction: t }
          );
        } else if (outcome === 'UPHELD') {
          // Resume accrual — clear suspension flag, restore status
          const totalPaid = parseFloat(fine.total_paid);
          const issuedAmount = parseFloat(fine.issued_amount);
          const accrued = parseFloat(fine.accrued_interest);
          const outstanding = Math.max(0, parseFloat((issuedAmount + accrued - totalPaid).toFixed(2)));

          await fine.update(
            {
              status: outstanding === 0 ? 'PAID' : totalPaid > 0 ? 'PARTIAL' : 'UNPAID',
              total_outstanding: outstanding,
              appeal_suspension_start: null,
            },
            { transaction: t }
          );
        }
      }
    }

    await notificationService.emit({
      recipientId: appeal.appellant_id,
      recipientType: 'applicant',
      eventType: 'APPEAL_DECIDED',
      referenceId: appeal.id,
      payload: { outcome, outcome_notes },
    });

    return appeal.reload({ transaction: t });
  });
}

/**
 * Withdraws an open appeal.
 */
async function withdrawAppeal(appealId, userId) {
  return sequelize.transaction(async (t) => {
    const appeal = await Appeal.findByPk(appealId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!appeal) {
      throw new AppError('Appeal not found.', 404);
    }

    if (appeal.appellant_id !== userId) {
      throw new AppError('Only the appellant can withdraw their own appeal.', 403);
    }

    if (appeal.status !== 'OPEN') {
      throw new AppError(`Cannot withdraw an appeal in status: ${appeal.status}.`, 409);
    }

    await appeal.update({ status: 'WITHDRAWN' }, { transaction: t });

    // Resume fine accrual if a fine appeal is withdrawn
    if (appeal.appeal_type === 'FINE') {
      const fine = await Fine.findByPk(appeal.reference_id, { transaction: t });
      if (fine && fine.status === 'UNDER_APPEAL') {
        const totalPaid = parseFloat(fine.total_paid);
        const issuedAmount = parseFloat(fine.issued_amount);
        const accrued = parseFloat(fine.accrued_interest);
        const outstanding = Math.max(0, parseFloat((issuedAmount + accrued - totalPaid).toFixed(2)));

        await fine.update(
          {
            status: outstanding === 0 ? 'PAID' : totalPaid > 0 ? 'PARTIAL' : 'UNPAID',
            total_outstanding: outstanding,
            appeal_suspension_start: null,
          },
          { transaction: t }
        );
      }
    }

    await notificationService.emit({
      recipientId: userId,
      recipientType: 'applicant',
      eventType: 'APPEAL_WITHDRAWN',
      referenceId: appeal.id,
      payload: {},
    });

    return appeal.reload({ transaction: t });
  });
}

module.exports = {
  fileAppeal,
  listAppeals,
  getAppealById,
  adjudicate,
  withdrawAppeal,
};

// @staged 2025-11-13
