'use strict';

const { sequelize, Violation, Fine, Permit, Contractor, User } = require('../models');
const { AppError } = require('../middleware/error.middleware');
const {
  CATEGORY_BASE_FINES,
  SEVERITY_MULTIPLIERS,
  CATEGORY_FINE_MULTIPLIERS,
} = require('../models/Violation');
const notificationService = require('./notification.service');

const GRACE_PERIOD_DAYS_DEFAULT = 14;

/**
 * Raises a new violation.
 * CRITICAL violations automatically set enforcement_hold on the permit.
 */
async function raiseViolation(inspectorId, data) {
  const {
    permit_id,
    site_address,
    violation_category,
    severity,
    description,
    site_evidence_reference,
  } = data;

  return sequelize.transaction(async (t) => {
    // Validate permit if provided
    let permit = null;
    if (permit_id) {
      permit = await Permit.findByPk(permit_id, { transaction: t, lock: t.LOCK.UPDATE });
      if (!permit) {
        throw new AppError('Permit not found.', 404);
      }
    }

    const resolvedAddress = site_address || (permit ? permit.site_address : null);
    if (!resolvedAddress) {
      throw new AppError('Site address is required when permit_id is not provided.', 422);
    }

    const violation = await Violation.create(
      {
        permit_id: permit_id || null,
        site_address: resolvedAddress,
        raised_by: inspectorId,
        violation_category,
        severity,
        description,
        site_evidence_reference: site_evidence_reference || null,
        resolution_status: 'OPEN',
      },
      { transaction: t }
    );

    // Set enforcement hold for CRITICAL violations
    if (severity === 'CRITICAL' && permit) {
      await permit.update({ enforcement_hold: true }, { transaction: t });
    }

    // Issue fine immediately
    await issueFine(violation, permit, t);

    // Notify applicant if permit is linked
    if (permit) {
      await notificationService.emit({
        recipientId: permit.applicant_id,
        recipientType: 'applicant',
        eventType: 'VIOLATION_RAISED',
        referenceId: violation.id,
        payload: {
          permit_id: permit.id,
          category: violation_category,
          severity,
          description,
        },
      });
    }

    return violation.reload({ transaction: t, include: [{ model: Fine, as: 'fine' }] });
  });
}

/**
 * Lists violations with filters.
 */
async function listViolations(filters = {}) {
  const where = {};

  if (filters.permit_id) {
    where.permit_id = filters.permit_id;
  }
  if (filters.severity) {
    where.severity = filters.severity;
  }
  if (filters.violation_category) {
    where.violation_category = filters.violation_category;
  }
  if (filters.resolution_status) {
    where.resolution_status = filters.resolution_status;
  }

  const { rows, count } = await Violation.findAndCountAll({
    where,
    include: [
      { model: User, as: 'inspector', attributes: ['id', 'full_name'] },
      { model: Fine, as: 'fine', required: false },
    ],
    order: [['created_at', 'DESC']],
    limit: filters.limit || 50,
    offset: filters.offset || 0,
  });

  return { violations: rows, total: count };
}

/**
 * Gets violation detail by ID.
 */
async function getViolationById(violationId) {
  const violation = await Violation.findByPk(violationId, {
    include: [
      { model: User, as: 'inspector', attributes: ['id', 'full_name', 'email'] },
      { model: Fine, as: 'fine', required: false },
      { model: Permit, as: 'permit', required: false },
    ],
  });

  if (!violation) {
    throw new AppError('Violation not found.', 404);
  }

  return violation;
}

/**
 * Marks a violation as RESOLVED and lifts enforcement hold if applicable.
 * Also restores contractor compliance score.
 */
async function resolveViolation(violationId, inspectorId) {
  return sequelize.transaction(async (t) => {
    const violation = await Violation.findByPk(violationId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!violation) {
      throw new AppError('Violation not found.', 404);
    }

    const resolvableStatuses = ['OPEN', 'UNDER_REVIEW'];
    if (!resolvableStatuses.includes(violation.resolution_status)) {
      throw new AppError(
        `Cannot resolve a violation in status: ${violation.resolution_status}.`,
        409
      );
    }

    await violation.update(
      {
        resolution_status: 'RESOLVED',
        resolved_by: inspectorId,
        resolved_at: new Date(),
      },
      { transaction: t }
    );

    // Lift enforcement hold if this was the only critical violation
    if (violation.severity === 'CRITICAL' && violation.permit_id) {
      const { Op } = require('sequelize');
      const otherCritical = await Violation.findOne({
        where: {
          permit_id: violation.permit_id,
          severity: 'CRITICAL',
          resolution_status: { [Op.in]: ['OPEN', 'UNDER_REVIEW'] },
          id: { [Op.ne]: violationId },
        },
        transaction: t,
      });

      if (!otherCritical) {
        await Permit.update(
          { enforcement_hold: false },
          { where: { id: violation.permit_id }, transaction: t }
        );
      }
    }

    // Restore contractor compliance score
    if (violation.permit_id) {
      const permit = await Permit.findByPk(violation.permit_id, { transaction: t });
      if (permit && permit.contractor_id) {
        await restoreContractorScore(permit.contractor_id, violation.severity, t);
      }
    }

    await notificationService.emit({
      recipientId: inspectorId,
      recipientType: 'inspector',
      eventType: 'VIOLATION_RESOLVED',
      referenceId: violation.id,
      payload: { violation_category: violation.violation_category, severity: violation.severity },
    });

    return violation.reload({ transaction: t });
  });
}

/**
 * Dismisses a violation (supervisor only).
 */
async function dismissViolation(violationId, supervisorId, justification) {
  if (!justification || justification.trim().length === 0) {
    throw new AppError('Justification is required to dismiss a violation.', 422);
  }

  return sequelize.transaction(async (t) => {
    const violation = await Violation.findByPk(violationId, {
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!violation) {
      throw new AppError('Violation not found.', 404);
    }

    if (violation.resolution_status === 'DISMISSED') {
      throw new AppError('Violation is already dismissed.', 409);
    }

    await violation.update(
      {
        resolution_status: 'DISMISSED',
        resolved_by: supervisorId,
        resolved_at: new Date(),
        dismiss_justification: justification,
      },
      { transaction: t }
    );

    // Lift enforcement hold if CRITICAL
    if (violation.severity === 'CRITICAL' && violation.permit_id) {
      const { Op } = require('sequelize');
      const otherCritical = await Violation.findOne({
        where: {
          permit_id: violation.permit_id,
          severity: 'CRITICAL',
          resolution_status: { [Op.in]: ['OPEN', 'UNDER_REVIEW'] },
          id: { [Op.ne]: violationId },
        },
        transaction: t,
      });

      if (!otherCritical) {
        await Permit.update(
          { enforcement_hold: false },
          { where: { id: violation.permit_id }, transaction: t }
        );
      }
    }

    // Also dismiss the associated fine
    const fine = await Fine.findOne({ where: { violation_id: violationId }, transaction: t });
    if (fine && fine.status !== 'PAID') {
      await fine.update({ status: 'DISMISSED' }, { transaction: t });
    }

    await notificationService.emit({
      recipientId: supervisorId,
      recipientType: 'officer',
      eventType: 'VIOLATION_DISMISSED',
      referenceId: violation.id,
      payload: { justification },
    });

    return violation.reload({ transaction: t });
  });
}

// --- Internal helpers ---

/**
 * Issues a fine for a confirmed violation.
 * Amount = base_fine * severity_multiplier * permit_type.fine_category_multiplier
 */
async function issueFine(violation, permit, transaction) {
  const baseFine = CATEGORY_BASE_FINES[violation.violation_category] || 5000;
  const severityMultiplier = SEVERITY_MULTIPLIERS[violation.severity] || 1.0;

  let permitTypeMultiplier = 1.0;
  if (permit) {
    const PermitType = require('../models').PermitType;
    const permitType = await PermitType.findByPk(permit.permit_type_id, { transaction });
    if (permitType) {
      permitTypeMultiplier = parseFloat(permitType.fine_category_multiplier) || 1.0;
    }
  }

  const issuedAmount = parseFloat(
    (baseFine * severityMultiplier * permitTypeMultiplier).toFixed(2)
  );

  const today = new Date();
  const gracePeriodExpiry = new Date(today);
  gracePeriodExpiry.setDate(gracePeriodExpiry.getDate() + GRACE_PERIOD_DAYS_DEFAULT);

  const fine = await Fine.create(
    {
      violation_id: violation.id,
      issued_amount: issuedAmount,
      grace_period_days: GRACE_PERIOD_DAYS_DEFAULT,
      grace_period_expiry: gracePeriodExpiry.toISOString().split('T')[0],
      accrued_interest: 0,
      total_paid: 0,
      total_outstanding: issuedAmount,
      status: 'UNPAID',
    },
    { transaction }
  );

  // Decrement contractor compliance score
  if (permit && permit.contractor_id) {
    await decrementContractorScore(permit.contractor_id, violation.severity, transaction);
  }

  // Notify fine issuance
  if (permit) {
    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'FINE_ISSUED',
      referenceId: fine.id,
      payload: { violation_id: violation.id, amount: issuedAmount },
    });
  }

  return fine;
}

const SCORE_DECREMENTS = { MINOR: 5, MAJOR: 15, CRITICAL: 30 };
const SCORE_INCREMENTS = { MINOR: 3, MAJOR: 10, CRITICAL: 20 };

async function decrementContractorScore(contractorId, severity, transaction) {
  const contractor = await Contractor.findByPk(contractorId, { transaction });
  if (!contractor) {
    return;
  }

  const decrement = SCORE_DECREMENTS[severity] || 5;
  const newScore = Math.max(0, contractor.compliance_score - decrement);
  const riskFlag = newScore < 40 ? 'HIGH_RISK' : 'NORMAL';

  await contractor.update({ compliance_score: newScore, risk_flag: riskFlag }, { transaction });
}

async function restoreContractorScore(contractorId, severity, transaction) {
  const contractor = await Contractor.findByPk(contractorId, { transaction });
  if (!contractor) {
    return;
  }

  const increment = SCORE_INCREMENTS[severity] || 3;
  const newScore = Math.min(100, contractor.compliance_score + increment);
  const riskFlag = newScore < 40 ? 'HIGH_RISK' : 'NORMAL';

  await contractor.update({ compliance_score: newScore, risk_flag: riskFlag }, { transaction });
}

module.exports = {
  raiseViolation,
  listViolations,
  getViolationById,
  resolveViolation,
  dismissViolation,
  issueFine,
};

// @staged 2025-11-04
