'use strict';

const cron = require('node-cron');
const { runAccrual } = require('../services/fineAccrual.service');
const { runSlaCheck } = require('../services/slaMonitor.service');
const logger = require('../utils/logger');

/**
 * Nightly job — runs three tasks in sequence:
 *  1. Fine interest accrual
 *  2. SLA breach detection
 *  3. Permit expiry processing
 */
async function runNightlyJob(runDate) {
  const startTime = Date.now();
  logger.info('Nightly job started', { run_date: runDate || 'today' });

  const results = {
    accrual: null,
    sla: null,
    expiry: null,
    errors: [],
  };

  // 1. Fine accrual
  try {
    results.accrual = await runAccrual(runDate);
  } catch (err) {
    logger.error('Fine accrual job failed', { error: err.message });
    results.errors.push({ task: 'accrual', error: err.message });
  }

  // 2. SLA monitoring
  try {
    results.sla = await runSlaCheck(runDate);
  } catch (err) {
    logger.error('SLA monitor job failed', { error: err.message });
    results.errors.push({ task: 'sla', error: err.message });
  }

  // 3. Permit expiry
  try {
    results.expiry = await runPermitExpiry(runDate);
  } catch (err) {
    logger.error('Permit expiry job failed', { error: err.message });
    results.errors.push({ task: 'expiry', error: err.message });
  }

  const duration = Date.now() - startTime;
  logger.info('Nightly job completed', { duration_ms: duration, results });

  return results;
}

/**
 * Processes permit expiry: sets ACTIVE permits past their expiry_date to EXPIRED.
 * @param {string} [runDate]
 */
async function runPermitExpiry(runDate) {
  const { Op } = require('sequelize');
  const { Permit, PermitStageHistory, User } = require('../models');
  const notificationService = require('../services/notification.service');

  const today = runDate || new Date().toISOString().split('T')[0];

  const expiredPermits = await Permit.findAll({
    where: {
      status: 'ACTIVE',
      expiry_date: { [Op.lte]: today },
    },
  });

  let processed = 0;

  // Use a system user ID for audit records (first admin or null)
  const systemUser = await User.findOne({ where: { role: 'admin' } });
  const systemUserId = systemUser ? systemUser.id : null;

  for (const permit of expiredPermits) {
    try {
      if (systemUserId) {
        await PermitStageHistory.create({
          permit_id: permit.id,
          from_stage: 'ACTIVE',
          to_stage: 'EXPIRED',
          officer_id: systemUserId,
          sla_breached: false,
          notes: 'Permit expired automatically by nightly job.',
        });
      }

      await permit.update({ status: 'EXPIRED', current_stage: 'EXPIRED' });

      await notificationService.emit({
        recipientId: permit.applicant_id,
        recipientType: 'applicant',
        eventType: 'PERMIT_EXPIRED',
        referenceId: permit.id,
        payload: { permit_number: permit.permit_number, expiry_date: permit.expiry_date },
      });

      processed++;
    } catch (err) {
      logger.error('Failed to expire permit', { permit_id: permit.id, error: err.message });
    }
  }

  logger.info('Permit expiry processed', { processed, total: expiredPermits.length });
  return { processed, total: expiredPermits.length };
}

/**
 * Schedules the nightly cron job.
 * Call this from server.js after DB connection is established.
 */
function scheduleNightlyJob() {
  const cronExpression = process.env.ACCRUAL_JOB_CRON || '5 0 * * *';

  cron.schedule(cronExpression, async () => {
    try {
      await runNightlyJob();
    } catch (err) {
      logger.error('Nightly job scheduler error', { error: err.message });
    }
  });

  logger.info('Nightly job scheduled', { cron: cronExpression });
}

module.exports = { runNightlyJob, runPermitExpiry, scheduleNightlyJob };

// @staged 2026-01-09
