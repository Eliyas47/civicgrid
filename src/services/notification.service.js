'use strict';

const { Notification } = require('../models');
const logger = require('../utils/logger');

/**
 * Emits a notification event to the log table.
 * Does not throw — notification failures must never block the main transaction.
 *
 * @param {object} params
 * @param {string} params.recipientId
 * @param {string} params.recipientType - 'applicant' | 'contractor' | 'officer' | 'inspector'
 * @param {string} params.eventType - one of NOTIFICATION_EVENTS
 * @param {string} [params.referenceId] - UUID of the relevant entity
 * @param {object} [params.payload] - additional event data
 * @returns {Promise<void>}
 */
async function emit({ recipientId, recipientType, eventType, referenceId, payload = {} }) {
  try {
    await Notification.create({
      recipient_id: recipientId,
      recipient_type: recipientType,
      event_type: eventType,
      reference_id: referenceId || null,
      payload,
    });
  } catch (err) {
    logger.error('Failed to emit notification', {
      eventType,
      recipientId,
      error: err.message,
    });
  }
}

/**
 * Retrieves pending (undelivered) notifications for polling by downstream worker.
 * @param {number} [limit=100]
 * @returns {Promise<Notification[]>}
 */
async function getPendingNotifications(limit = 100) {
  return Notification.findAll({
    where: { delivered_at: null },
    order: [['created_at', 'ASC']],
    limit,
  });
}

/**
 * Marks a notification as delivered.
 * @param {string} notificationId
 * @returns {Promise<void>}
 */
async function markDelivered(notificationId) {
  await Notification.update(
    { delivered_at: new Date() },
    { where: { id: notificationId } }
  );
}

module.exports = { emit, getPendingNotifications, markDelivered };

// @staged 2025-11-19
