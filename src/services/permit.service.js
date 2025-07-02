'use strict';

const { Op } = require('sequelize');
const {
  sequelize,
  Permit,
  PermitType,
  PermitStageHistory,
  PermitDocument,
  Contractor,
  User,
  PermitFee,
  Violation,
} = require('../models');
const { AppError } = require('../middleware/error.middleware');
const { generatePermitNumber } = require('../utils/permitNumber');
const { workingDaysBetween } = require('../utils/workingDays');
const { createPermitFee } = require('./feeCalculation.service');
const { initInspectionChain } = require('./inspection.service');
const notificationService = require('./notification.service');

/**
 * Submits a new permit application.
 */
async function submitApplication(applicantId, data) {
  const {
    permit_type_id,
    contractor_id,
    site_address,
    project_description,
    declared_valuation,
    expected_start_date,
    surcharge_context = {},
  } = data;

  const permitType = await PermitType.findByPk(permit_type_id);
  if (!permitType || !permitType.is_active) {
    throw new AppError('Permit type not found or inactive.', 404);
  }

  // Validate contractor licence if provided
  if (contractor_id) {
    const contractor = await Contractor.findByPk(contractor_id);
    if (!contractor) {
      throw new AppError('Contractor not found.', 404);
    }

    const today = new Date();
    const licenceExpiry = new Date(contractor.licence_expiry);
    if (licenceExpiry < today) {
      throw new AppError(
        `Contractor licence expired on ${contractor.licence_expiry}. Renewal required before permit application.`,
        422
      );
    }
  }

  return sequelize.transaction(async (t) => {
    const permitNumber = await generatePermitNumber(Permit, permitType.type_code);

    const permit = await Permit.create(
      {
        permit_number: permitNumber,
        permit_type_id,
        applicant_id: applicantId,
        contractor_id: contractor_id || null,
        site_address,
        project_description,
        declared_valuation,
        expected_start_date: expected_start_date || null,
        status: 'DOCUMENT_REVIEW',
        current_stage: 'DOCUMENT_REVIEW',
      },
      { transaction: t }
    );

    // Compute and attach fee estimate
    await createPermitFee(permit.id, permit_type_id, declared_valuation, surcharge_context, t);

    // Emit notification
    await notificationService.emit({
      recipientId: applicantId,
      recipientType: 'applicant',
      eventType: 'PERMIT_STAGE_ADVANCED',
      referenceId: permit.id,
      payload: { permit_number: permitNumber, stage: 'DOCUMENT_REVIEW' },
    });

    // Warn if HIGH_RISK contractor
    let contractorWarning = null;
    if (contractor_id) {
      const contractor = await Contractor.findByPk(contractor_id, { transaction: t });
      if (contractor && contractor.risk_flag === 'HIGH_RISK') {
        contractorWarning = `Warning: Contractor "${contractor.company_name}" is flagged as HIGH_RISK (compliance score: ${contractor.compliance_score}).`;
      }
    }

    const result = await Permit.findByPk(permit.id, {
      include: [
        { model: PermitType, as: 'permit_type' },
        { model: PermitFee, as: 'fee' },
      ],
      transaction: t,
    });

    return { permit: result, warning: contractorWarning };
  });
}

/**
 * Lists permits with optional filters. Restricted to officer/supervisor/admin.
 */
async function listPermits(filters = {}) {
  const where = {};

  if (filters.status) {
    where.status = filters.status;
  }
  if (filters.permit_type_id) {
    where.permit_type_id = filters.permit_type_id;
  }
  if (filters.applicant_id) {
    where.applicant_id = filters.applicant_id;
  }
  if (filters.date_from || filters.date_to) {
    where.created_at = {};
    if (filters.date_from) {
      where.created_at[Op.gte] = new Date(filters.date_from);
    }
    if (filters.date_to) {
      where.created_at[Op.lte] = new Date(filters.date_to);
    }
  }

  const { rows, count } = await Permit.findAndCountAll({
    where,
    include: [
      { model: PermitType, as: 'permit_type', attributes: ['id', 'name', 'type_code'] },
      { model: User, as: 'applicant', attributes: ['id', 'full_name', 'email'] },
    ],
    order: [['created_at', 'DESC']],
    limit: filters.limit || 50,
    offset: filters.offset || 0,
  });

  return { permits: rows, total: count };
}

/**
 * Lists permits belonging to the current applicant/contractor.
 */
async function listMyPermits(userId, filters = {}) {
  return listPermits({ ...filters, applicant_id: userId });
}

/**
 * Gets full permit detail.
 */
async function getPermitById(permitId) {
  const permit = await Permit.findByPk(permitId, {
    include: [
      { model: PermitType, as: 'permit_type' },
      { model: User, as: 'applicant', attributes: ['id', 'full_name', 'email', 'role'] },
      { model: Contractor, as: 'contractor' },
      { model: PermitFee, as: 'fee' },
    ],
  });

  if (!permit) {
    throw new AppError('Permit not found.', 404);
  }

  return permit;
}

/**
 * Advances a permit to its next stage.
 * Guards: checklist complete, fee paid (from TECHNICAL_ASSESSMENT), no open CRITICAL violations (from DIRECTOR_SIGN_OFF).
 */
async function advanceStage(permitId, officerId, notes = '') {
  return sequelize.transaction(async (t) => {
    const permit = await Permit.findByPk(permitId, {
      include: [{ model: PermitType, as: 'permit_type' }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    const terminalStages = ['ACTIVE', 'REVOKED', 'EXPIRED', 'APPROVED'];
    if (terminalStages.includes(permit.status)) {
      throw new AppError(`Permit is in a terminal or non-advanceable status: ${permit.status}.`, 409);
    }

    if (permit.enforcement_hold) {
      throw new AppError(
        'Permit has an active enforcement hold due to a CRITICAL violation. Resolve all CRITICAL violations before advancing.',
        409
      );
    }

    const stageSequence = permit.permit_type.stage_sequence;
    const currentIndex = stageSequence.indexOf(permit.current_stage);

    if (currentIndex === -1) {
      throw new AppError(`Current stage "${permit.current_stage}" not found in permit type sequence.`, 500);
    }

    // Guard: document checklist for current stage must be complete
    await assertChecklistComplete(permit, t);

    // Guard: fee must be paid from TECHNICAL_ASSESSMENT onward
    const feeRequiredFrom = 'TECHNICAL_ASSESSMENT';
    const feeRequiredIndex = stageSequence.indexOf(feeRequiredFrom);
    if (currentIndex >= feeRequiredIndex) {
      const feePaid = await isFeeFullyPaidTx(permit.id, t);
      if (!feePaid) {
        throw new AppError(
          'Permit fee must be paid in full before advancing past TECHNICAL_ASSESSMENT.',
          409
        );
      }
    }

    // Guard: no open CRITICAL violations from DIRECTOR_SIGN_OFF onward
    const directorIndex = stageSequence.indexOf('DIRECTOR_SIGN_OFF');
    if (currentIndex >= directorIndex && directorIndex !== -1) {
      const criticalViolation = await Violation.findOne({
        where: {
          permit_id: permit.id,
          severity: 'CRITICAL',
          resolution_status: { [Op.in]: ['OPEN', 'UNDER_REVIEW'] },
        },
        transaction: t,
      });

      if (criticalViolation) {
        throw new AppError(
          'Cannot advance: there is an open CRITICAL violation on this permit. Resolve it first.',
          409
        );
      }
    }

    // Determine next stage
    let nextStage;
    let nextStatus;

    if (currentIndex < stageSequence.length - 1) {
      nextStage = stageSequence[currentIndex + 1];
      nextStatus = nextStage;
    } else {
      // All stages passed → APPROVED
      nextStage = 'APPROVED';
      nextStatus = 'APPROVED';
    }

    // Check SLA breach
    const lastHistory = await PermitStageHistory.findOne({
      where: { permit_id: permit.id, to_stage: permit.current_stage },
      order: [['created_at', 'DESC']],
      transaction: t,
    });

    const stageStart = lastHistory ? new Date(lastHistory.created_at) : new Date(permit.created_at);
    const now = new Date();
    const workingDaysElapsed = workingDaysBetween(stageStart, now);
    const slaTarget = (permit.permit_type.sla_targets || {})[permit.current_stage] || Infinity;
    const slaBreached = workingDaysElapsed > slaTarget;

    // Record history
    await PermitStageHistory.create(
      {
        permit_id: permit.id,
        from_stage: permit.current_stage,
        to_stage: nextStage,
        officer_id: officerId,
        sla_breached: slaBreached,
        notes,
      },
      { transaction: t }
    );

    // Update permit
    await permit.update(
      {
        current_stage: nextStage,
        status: nextStatus,
      },
      { transaction: t }
    );

    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'PERMIT_STAGE_ADVANCED',
      referenceId: permit.id,
      payload: {
        permit_number: permit.permit_number,
        from_stage: permit.current_stage,
        to_stage: nextStage,
        sla_breached: slaBreached,
      },
    });

    return permit.reload({ transaction: t });
  });
}

/**
 * Rejects the current stage and returns permit to DOCUMENT_REVIEW.
 */
async function rejectStage(permitId, officerId, rejectionReason) {
  if (!rejectionReason || rejectionReason.trim().length === 0) {
    throw new AppError('A rejection reason is required.', 422);
  }

  return sequelize.transaction(async (t) => {
    const permit = await Permit.findByPk(permitId, {
      include: [{ model: PermitType, as: 'permit_type' }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    const rejectableStatuses = [
      'DOCUMENT_REVIEW',
      'TECHNICAL_ASSESSMENT',
      'ZONING_CLEARANCE',
      'DIRECTOR_SIGN_OFF',
    ];

    if (!rejectableStatuses.includes(permit.status)) {
      throw new AppError(`Cannot reject a permit in status: ${permit.status}.`, 409);
    }

    await PermitStageHistory.create(
      {
        permit_id: permit.id,
        from_stage: permit.current_stage,
        to_stage: 'DOCUMENT_REVIEW',
        officer_id: officerId,
        sla_breached: false,
        notes: `REJECTED: ${rejectionReason}`,
      },
      { transaction: t }
    );

    await permit.update(
      {
        current_stage: 'DOCUMENT_REVIEW',
        status: 'DOCUMENT_REVIEW',
      },
      { transaction: t }
    );

    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'PERMIT_STAGE_REJECTED',
      referenceId: permit.id,
      payload: {
        permit_number: permit.permit_number,
        rejected_stage: permit.current_stage,
        reason: rejectionReason,
      },
    });

    return permit.reload({ transaction: t });
  });
}

/**
 * Issues an APPROVED permit — sets status to ACTIVE and initialises inspection chain.
 */
async function issuePermit(permitId, officerId) {
  return sequelize.transaction(async (t) => {
    const permit = await Permit.findByPk(permitId, {
      include: [{ model: PermitType, as: 'permit_type' }],
      transaction: t,
      lock: t.LOCK.UPDATE,
    });

    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    if (permit.status !== 'APPROVED') {
      throw new AppError(`Permit must be in APPROVED status to issue. Current: ${permit.status}.`, 409);
    }

    const today = new Date();
    const issuedDate = today.toISOString().split('T')[0];
    const expiryDate = new Date(today);
    expiryDate.setDate(expiryDate.getDate() + (permit.permit_type.validity_days || 365));
    const expiryDateStr = expiryDate.toISOString().split('T')[0];

    await PermitStageHistory.create(
      {
        permit_id: permit.id,
        from_stage: 'APPROVED',
        to_stage: 'ACTIVE',
        officer_id: officerId,
        sla_breached: false,
        notes: 'Permit issued.',
      },
      { transaction: t }
    );

    await permit.update(
      {
        status: 'ACTIVE',
        current_stage: 'ACTIVE',
        issued_date: issuedDate,
        expiry_date: expiryDateStr,
      },
      { transaction: t }
    );

    // Initialise inspection chain
    await initInspectionChain(permit.id, permit.permit_type, issuedDate, t);

    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'PERMIT_ISSUED',
      referenceId: permit.id,
      payload: {
        permit_number: permit.permit_number,
        issued_date: issuedDate,
        expiry_date: expiryDateStr,
      },
    });

    return permit.reload({ transaction: t });
  });
}

/**
 * Suspends an ACTIVE permit.
 */
async function suspendPermit(permitId, supervisorId, reason) {
  if (!reason || reason.trim().length === 0) {
    throw new AppError('A suspension reason is required.', 422);
  }

  return sequelize.transaction(async (t) => {
    const permit = await Permit.findByPk(permitId, { transaction: t, lock: t.LOCK.UPDATE });

    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    if (permit.status !== 'ACTIVE') {
      throw new AppError(`Only ACTIVE permits can be suspended. Current: ${permit.status}.`, 409);
    }

    await PermitStageHistory.create(
      {
        permit_id: permit.id,
        from_stage: 'ACTIVE',
        to_stage: 'SUSPENDED',
        officer_id: supervisorId,
        notes: reason,
      },
      { transaction: t }
    );

    await permit.update(
      { status: 'SUSPENDED', current_stage: 'SUSPENDED', suspension_reason: reason },
      { transaction: t }
    );

    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'PERMIT_SUSPENDED',
      referenceId: permit.id,
      payload: { permit_number: permit.permit_number, reason },
    });

    return permit.reload({ transaction: t });
  });
}

/**
 * Reinstates a SUSPENDED permit.
 */
async function reinstatePermit(permitId, supervisorId, notes = '') {
  return sequelize.transaction(async (t) => {
    const permit = await Permit.findByPk(permitId, { transaction: t, lock: t.LOCK.UPDATE });

    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    if (permit.status !== 'SUSPENDED') {
      throw new AppError(`Only SUSPENDED permits can be reinstated. Current: ${permit.status}.`, 409);
    }

    await PermitStageHistory.create(
      {
        permit_id: permit.id,
        from_stage: 'SUSPENDED',
        to_stage: 'ACTIVE',
        officer_id: supervisorId,
        notes,
      },
      { transaction: t }
    );

    await permit.update(
      { status: 'ACTIVE', current_stage: 'ACTIVE', suspension_reason: null },
      { transaction: t }
    );

    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'PERMIT_REINSTATED',
      referenceId: permit.id,
      payload: { permit_number: permit.permit_number },
    });

    return permit.reload({ transaction: t });
  });
}

/**
 * Revokes a permit permanently.
 */
async function revokePermit(permitId, supervisorId, reason) {
  if (!reason || reason.trim().length === 0) {
    throw new AppError('A revocation reason is required.', 422);
  }

  return sequelize.transaction(async (t) => {
    const permit = await Permit.findByPk(permitId, { transaction: t, lock: t.LOCK.UPDATE });

    if (!permit) {
      throw new AppError('Permit not found.', 404);
    }

    const revocableStatuses = ['ACTIVE', 'SUSPENDED'];
    if (!revocableStatuses.includes(permit.status)) {
      throw new AppError(`Cannot revoke a permit in status: ${permit.status}.`, 409);
    }

    await PermitStageHistory.create(
      {
        permit_id: permit.id,
        from_stage: permit.current_stage,
        to_stage: 'REVOKED',
        officer_id: supervisorId,
        notes: reason,
      },
      { transaction: t }
    );

    await permit.update(
      { status: 'REVOKED', current_stage: 'REVOKED', revocation_reason: reason },
      { transaction: t }
    );

    await notificationService.emit({
      recipientId: permit.applicant_id,
      recipientType: 'applicant',
      eventType: 'PERMIT_REVOKED',
      referenceId: permit.id,
      payload: { permit_number: permit.permit_number, reason },
    });

    return permit.reload({ transaction: t });
  });
}

/**
 * Gets full stage transition history for a permit.
 */
async function getPermitHistory(permitId) {
  const permit = await Permit.findByPk(permitId);
  if (!permit) {
    throw new AppError('Permit not found.', 404);
  }

  const history = await PermitStageHistory.findAll({
    where: { permit_id: permitId },
    include: [{ model: User, as: 'officer', attributes: ['id', 'full_name', 'role'] }],
    order: [['created_at', 'ASC']],
  });

  return history;
}

/**
 * Uploads a document against a permit checklist.
 */
async function uploadDocument(permitId, uploaderId, docData) {
  const permit = await Permit.findByPk(permitId, {
    include: [{ model: PermitType, as: 'permit_type' }],
  });

  if (!permit) {
    throw new AppError('Permit not found.', 404);
  }

  const doc = await PermitDocument.create({
    permit_id: permitId,
    document_type: docData.document_type,
    filename: docData.filename,
    storage_reference: docData.storage_reference || docData.filename,
    uploader_id: uploaderId,
    checklist_stage: docData.checklist_stage || permit.current_stage,
    uploaded_at: new Date(),
  });

  return doc;
}

/**
 * Lists documents for a permit.
 */
async function getPermitDocuments(permitId) {
  const permit = await Permit.findByPk(permitId);
  if (!permit) {
    throw new AppError('Permit not found.', 404);
  }

  return PermitDocument.findAll({
    where: { permit_id: permitId },
    include: [{ model: User, as: 'uploader', attributes: ['id', 'full_name'] }],
    order: [['uploaded_at', 'ASC']],
  });
}

// --- Internal helpers ---

async function assertChecklistComplete(permit, transaction) {
  const permitType = permit.permit_type;
  const checklist = (permitType.document_checklist || {})[permit.current_stage] || [];

  if (checklist.length === 0) {
    return; // No checklist requirement for this stage
  }

  const uploadedDocs = await PermitDocument.findAll({
    where: {
      permit_id: permit.id,
      checklist_stage: permit.current_stage,
    },
    transaction,
  });

  const uploadedTypes = new Set(uploadedDocs.map((d) => d.document_type));

  const missing = checklist.filter((required) => !uploadedTypes.has(required));
  if (missing.length > 0) {
    throw new AppError(
      `Missing required documents for ${permit.current_stage}: ${missing.join(', ')}`,
      409
    );
  }
}

async function isFeeFullyPaidTx(permitId, transaction) {
  const permitFee = await PermitFee.findOne({ where: { permit_id: permitId }, transaction });
  if (!permitFee) {
    return false;
  }
  return permitFee.payment_status === 'PAID';
}

module.exports = {
  submitApplication,
  listPermits,
  listMyPermits,
  getPermitById,
  advanceStage,
  rejectStage,
  issuePermit,
  suspendPermit,
  reinstatePermit,
  revokePermit,
  getPermitHistory,
  uploadDocument,
  getPermitDocuments,
};

// @staged 2025-07-02
