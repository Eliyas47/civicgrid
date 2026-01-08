'use strict';

const { Op } = require('sequelize');
const { Permit, PermitType, PermitStageHistory, User } = require('../models');
const { workingDaysBetween } = require('../utils/workingDays');
const notificationService = require('./notification.service');
const logger = require('../utils/logger');

const ACTIVE_STAGES = [
  'DOCUMENT_REVIEW',
  'TECHNICAL_ASSESSMENT',
  'ZONING_CLEARANCE',
  'DIRECTOR_SIGN_OFF',
];

/**
 * Nightly SLA monitoring job.
 * Flags stages that have exceeded their SLA target and emits escalation notifications.
 *
 * @param {string} [runDate] - optional YYYY-MM-DD override
 * @returns {Promise<{flagged: number, errors: number}>}
 */
async function runSlaCheck(runDate) {
  const today = runDate ? new Date(runDate) : new Date();

  logger.info('SLA monitor job started', { run_date: today.toISOString().split('T')[0] });

  const openPermits = await Permit.findAll({
    where: {
      status: { [Op.in]: ACTIVE_STAGES },
    },
    include: [{ model: PermitType, as: 'permit_type' }],
  });

  let flagged = 0;
  let errors = 0;

  for (const permit of openPermits) {
    try {
      const slaTargets = permit.permit_type.sla_targets || {};
      const slaTarget = slaTargets[permit.current_stage];

      if (!slaTarget) {
        continue;
      }

      // Find when the current stage started
      const stageEntry = await PermitStageHistory.findOne({
        where: {
          permit_id: permit.id,
          to_stage: permit.current_stage,
        },
        order: [['created_at', 'DESC']],
      });

      const stageStart = stageEntry ? new Date(stageEntry.created_at) : new Date(permit.created_at);
      const workingDaysElapsed = workingDaysBetween(stageStart, today);

      if (workingDaysElapsed > slaTarget) {
        // Find assigned supervisor to notify
        const supervisors = await User.findAll({ where: { role: 'supervisor', is_active: true } });

        for (const supervisor of supervisors) {
          await notificationService.emit({
            recipientId: supervisor.id,
            recipientType: 'officer',
            eventType: 'SLA_BREACH',
            referenceId: permit.id,
            payload: {
              permit_number: permit.permit_number,
              current_stage: permit.current_stage,
              working_days_elapsed: workingDaysElapsed,
              sla_target: slaTarget,
            },
          });
        }

        flagged++;
        logger.warn('SLA breach detected', {
          permit_id: permit.id,
          permit_number: permit.permit_number,
          stage: permit.current_stage,
          working_days_elapsed: workingDaysElapsed,
          sla_target: slaTarget,
        });
      }
    } catch (err) {
      errors++;
      logger.error('SLA check failed for permit', {
        permit_id: permit.id,
        error: err.message,
      });
    }
  }

  logger.info('SLA monitor job completed', { flagged, errors });
  return { flagged, errors };
}

module.exports = { runSlaCheck };

// @staged 2026-01-08
