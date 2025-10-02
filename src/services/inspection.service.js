'use strict';

const { sequelize, Inspection, RemediationWorkOrder, Permit, User } = require('../models');
const { AppError } = require('../middleware/error.middleware');
const notificationService = require('./notification.service');

/**
 * Initialises all inspection chain records when a permit is issued.
 * Phase 1 scheduling window opens on issued_date; all others are null until unlocked.
 *
 * @param {string} permitId
 * @param {object} permitType - PermitType instance with inspection_chain
 * @param {string} issuedDate - YYYY-MM-DD
 * @param {object} [transaction]
 */
async function initInspectionChain(permitId, permitType, issuedDate, transaction = null) {
  const chain = permitType.inspection_chain || [];

  if (chain.length === 0) {
    return; // No inspections required for this permit type
  }

  const records = chain.map((item) => ({
    permit_id: permitId,
    sequence: item.sequence,
    phase: item.phase,
    status: 'PENDING',
    scheduling_window_opens: item.sequence === 1 ? issuedDate : null,
  }));

  await Inspection.bulkCreate(records, { transaction });
}

/**
 * Gets all inspection records for a permit, ordered by sequence.
 */
async function getInspections(permitId) {
  const permit = await Permit.findByPk(permitId);
  if (!permit) {
    throw new AppError('Permit not found.', 404);
  }

  return Inspection.findAll({
    where: { permit_id: permitId },
    include: [
      { model: User, as: 'inspector', attributes: ['id', 'full_name', 'email'], required: false },
      { model: RemediationWorkOrder, as: 'remediation', required: false },
    ],
    order: [['sequence', 'ASC']],
  });
}

/**
 * Schedules an inspection for a specific sequence number.
 * Guards:
 *  - Previous phase must be PASSED (or sequence === 1)
 *  - No open remediation work order on the previous phase
 *
 * @param {string} permitId
 * @param {number} sequence
 * @param {string} requestedDate - YYYY-MM-DD
 * @param {object} [transaction]
 */
async function scheduleInspection(permitId, sequence, requestedDate, transaction = null) {
  const useTransaction = transaction || (await sequelize.transaction());
  const isOwnTx = !transaction;

  try {
    const permit = await Permit.findByPk(permitId, { transaction: useTransaction });
    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    if (permit.status === 'SUSPENDED' || permit.status === 'REVOKED') {
      throw new AppError(`Cannot schedule inspection: permit is ${permit.status}.`, 409);
    }

    if (permit.enforcement_hold) {
      throw new AppError(
        'Cannot schedule inspection: permit has an active enforcement hold.',
        409
      );
    }

    // Fetch all inspections for this permit ordered by sequence
    const inspections = await Inspection.findAll({
      where: { permit_id: permitId },
      order: [['sequence', 'ASC']],
      transaction: useTransaction,
    });

    const target = inspections.find((i) => i.sequence === Number(sequence));
    if (!target) {
      throw new AppError(`Inspection sequence ${sequence} not found for this permit.`, 404);
    }

    if (target.status === 'PASSED' || target.status === 'SKIPPED') {
      throw new AppError(`Inspection phase ${target.phase} is already ${target.status}.`, 409);
    }

    // Guard: previous phase must be PASSED (check by sequence field, not array index)
    if (sequence > 1) {
      const prevSequence = Number(sequence) - 1;
      const prevInspection = inspections.find((i) => i.sequence === prevSequence);

      if (!prevInspection) {
        throw new AppError(`Previous inspection (sequence ${prevSequence}) not found.`, 409);
      }

      if (prevInspection.status !== 'PASSED' && prevInspection.status !== 'SKIPPED') {
        throw new AppError(
          `Cannot schedule phase ${target.phase}: previous phase (sequence ${prevSequence}, ${prevInspection.phase}) must be PASSED or SKIPPED first.`,
          409
        );
      }

      // Guard: no open remediation on previous phase
      const openRemediation = await RemediationWorkOrder.findOne({
        where: {
          inspection_id: prevInspection.id,
          status: { $in: ['OPEN', 'SUBMITTED'] },
        },
        transaction: useTransaction,
      });

      if (openRemediation) {
        throw new AppError(
          `Cannot schedule phase ${target.phase}: open remediation work order exists for previous phase. Close it first.`,
          409
        );
      }
    }

    // Assign inspector by lowest workload (fewest SCHEDULED inspections)
    const inspector = await assignInspector(useTransaction);

    await target.update(
      {
        status: 'SCHEDULED',
        scheduled_date: requestedDate,
        inspector_id: inspector ? inspector.id : null,
        scheduling_window_opens: requestedDate,
      },
      { transaction: useTransaction }
    );

    if (inspector) {
      await notificationService.emit({
        recipientId: inspector.id,
        recipientType: 'inspector',
        eventType: 'INSPECTION_SCHEDULED',
        referenceId: target.id,
        payload: { permit_id: permitId, phase: target.phase, scheduled_date: requestedDate },
      });
    }

    if (isOwnTx) {
      await useTransaction.commit();
    }

    return target.reload({ transaction: isOwnTx ? null : useTransaction });
  } catch (err) {
    if (isOwnTx) {
      await useTransaction.rollback();
    }
    throw err;
  }
}

/**
 * Records an inspection outcome.
 *
 * PASSED  → unlocks next phase scheduling
 * FAILED  → creates remediation work order
 * DEFERRED → resets to PENDING, clears scheduled_date and inspector_id
 */
async function recordOutcome(permitId, sequence, inspectorId, outcomeData) {
  const { outcome, outcome_notes, new_scheduled_date, remediation } = outcomeData;

  const validOutcomes = ['PASSED', 'FAILED', 'DEFERRED'];
  if (!validOutcomes.includes(outcome)) {
    throw new AppError(`Invalid outcome. Must be one of: ${validOutcomes.join(', ')}.`, 422);
  }

  return sequelize.transaction(async (t) => {
    const inspections = await Inspection.findAll({
      where: { permit_id: permitId },
      order: [['sequence', 'ASC']],
      transaction: t,
    });

    const target = inspections.find((i) => i.sequence === Number(sequence));
    if (!target) {
      throw new AppError(`Inspection sequence ${sequence} not found.`, 404);
    }

    if (target.status !== 'SCHEDULED') {
      throw new AppError(
        `Cannot record outcome: inspection is not in SCHEDULED status (current: ${target.status}).`,
        409
      );
    }

    const today = new Date().toISOString().split('T')[0];

    if (outcome === 'PASSED') {
      await target.update(
        {
          status: 'PASSED',
          outcome_date: today,
          outcome_notes: outcome_notes || null,
        },
        { transaction: t }
      );

      // Unlock next phase
      const nextInspection = inspections.find((i) => i.sequence === Number(sequence) + 1);
      if (nextInspection) {
        await nextInspection.update(
          { scheduling_window_opens: today },
          { transaction: t }
        );
      }

      await notificationService.emit({
        recipientId: (await Permit.findByPk(permitId, { transaction: t })).applicant_id,
        recipientType: 'applicant',
        eventType: 'INSPECTION_PASSED',
        referenceId: target.id,
        payload: { permit_id: permitId, phase: target.phase },
      });
    } else if (outcome === 'FAILED') {
      await target.update(
        {
          status: 'FAILED',
          outcome_date: today,
          outcome_notes: outcome_notes || null,
        },
        { transaction: t }
      );

      // Create remediation work order
      const complianceDeadline = new Date();
      complianceDeadline.setDate(complianceDeadline.getDate() + 14);

      await RemediationWorkOrder.create(
        {
          inspection_id: target.id,
          permit_id: permitId,
          deficiency_description: remediation?.deficiency_description || outcome_notes || 'Inspection failed',
          required_actions: remediation?.required_actions || 'Address all identified deficiencies and re-schedule inspection.',
          compliance_deadline: complianceDeadline.toISOString().split('T')[0],
        },
        { transaction: t }
      );

      await notificationService.emit({
        recipientId: (await Permit.findByPk(permitId, { transaction: t })).applicant_id,
        recipientType: 'applicant',
        eventType: 'INSPECTION_FAILED',
        referenceId: target.id,
        payload: { permit_id: permitId, phase: target.phase },
      });
    } else if (outcome === 'DEFERRED') {
      // Reset to PENDING, clear assignment — applicant must re-schedule
      await target.update(
        {
          status: 'PENDING',
          scheduled_date: null,
          inspector_id: null,
          outcome_notes: outcome_notes || 'Inspection deferred.',
        },
        { transaction: t }
      );

      await notificationService.emit({
        recipientId: (await Permit.findByPk(permitId, { transaction: t })).applicant_id,
        recipientType: 'applicant',
        eventType: 'INSPECTION_DEFERRED',
        referenceId: target.id,
        payload: {
          permit_id: permitId,
          phase: target.phase,
          new_scheduled_date: new_scheduled_date || null,
        },
      });
    }

    return target.reload({ transaction: t });
  });
}

/**
 * Skips an inspection phase (supervisor only).
 */
async function skipInspection(permitId, sequence, supervisorId, justification) {
  if (!justification || justification.trim().length === 0) {
    throw new AppError('Justification is required to skip an inspection.', 422);
  }

  return sequelize.transaction(async (t) => {
    const inspections = await Inspection.findAll({
      where: { permit_id: permitId },
      order: [['sequence', 'ASC']],
      transaction: t,
    });

    const target = inspections.find((i) => i.sequence === Number(sequence));
    if (!target) {
      throw new AppError(`Inspection sequence ${sequence} not found.`, 404);
    }

    const today = new Date().toISOString().split('T')[0];

    await target.update(
      {
        status: 'SKIPPED',
        outcome_date: today,
        skip_justification: justification,
        skipped_by: supervisorId,
      },
      { transaction: t }
    );

    // Unlock next phase
    const nextInspection = inspections.find((i) => i.sequence === Number(sequence) + 1);
    if (nextInspection) {
      await nextInspection.update({ scheduling_window_opens: today }, { transaction: t });
    }

    return target.reload({ transaction: t });
  });
}

/**
 * Gets a remediation work order by ID.
 */
async function getRemediation(remediationId) {
  const remediation = await RemediationWorkOrder.findByPk(remediationId, {
    include: [
      { model: Inspection, as: 'inspection' },
      { model: Permit, as: 'permit' },
    ],
  });

  if (!remediation) {
    throw new AppError('Remediation work order not found.', 404);
  }

  return remediation;
}

/**
 * Submits a remediation completion report.
 */
async function submitRemediation(remediationId, report, submitterId) {
  const remediation = await RemediationWorkOrder.findByPk(remediationId);
  if (!remediation) {
    throw new AppError('Remediation work order not found.', 404);
  }

  if (remediation.status !== 'OPEN') {
    throw new AppError(`Remediation is already ${remediation.status}.`, 409);
  }

  await remediation.update({
    status: 'SUBMITTED',
    completion_report: report,
    completion_submitted_at: new Date(),
  });

  await notificationService.emit({
    recipientId: submitterId,
    recipientType: 'applicant',
    eventType: 'REMEDIATION_CREATED',
    referenceId: remediation.id,
    payload: { permit_id: remediation.permit_id },
  });

  return remediation.reload();
}

/**
 * Manually closes a remediation work order (supervisor).
 */
async function closeRemediation(remediationId, supervisorId, notes = '') {
  const remediation = await RemediationWorkOrder.findByPk(remediationId);
  if (!remediation) {
    throw new AppError('Remediation work order not found.', 404);
  }

  if (remediation.status === 'CLOSED') {
    throw new AppError('Remediation is already closed.', 409);
  }

  await remediation.update({
    status: 'CLOSED',
    closed_by: supervisorId,
    closed_at: new Date(),
    completion_report: remediation.completion_report || notes,
  });

  await notificationService.emit({
    recipientId: supervisorId,
    recipientType: 'officer',
    eventType: 'REMEDIATION_CLOSED',
    referenceId: remediation.id,
    payload: { permit_id: remediation.permit_id },
  });

  return remediation.reload();
}

// --- Internal helpers ---

/**
 * Assigns inspector based on fewest currently SCHEDULED inspections.
 * @param {object} transaction
 * @returns {Promise<User|null>}
 */
async function assignInspector(transaction) {
  const { fn, col, literal } = require('sequelize').Sequelize;

  const inspectors = await User.findAll({
    where: { role: 'inspector', is_active: true },
    transaction,
  });

  if (inspectors.length === 0) {
    return null;
  }

  // Count SCHEDULED inspections per inspector
  const counts = await Promise.all(
    inspectors.map(async (inspector) => {
      const count = await Inspection.count({
        where: { inspector_id: inspector.id, status: 'SCHEDULED' },
        transaction,
      });
      return { inspector, count };
    })
  );

  counts.sort((a, b) => a.count - b.count);
  return counts[0].inspector;
}

module.exports = {
  initInspectionChain,
  getInspections,
  scheduleInspection,
  recordOutcome,
  skipInspection,
  getRemediation,
  submitRemediation,
  closeRemediation,
};

// @staged 2025-10-02
