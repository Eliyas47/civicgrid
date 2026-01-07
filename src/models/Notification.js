'use strict';

const { DataTypes } = require('sequelize');

const NOTIFICATION_EVENTS = [
  'PERMIT_STAGE_ADVANCED',
  'PERMIT_STAGE_REJECTED',
  'PERMIT_ISSUED',
  'PERMIT_SUSPENDED',
  'PERMIT_REINSTATED',
  'PERMIT_REVOKED',
  'PERMIT_EXPIRED',
  'FEE_PAYMENT_RECEIVED',
  'FEE_EXEMPTION_APPROVED',
  'FEE_EXEMPTION_REJECTED',
  'INSPECTION_SCHEDULED',
  'INSPECTION_PASSED',
  'INSPECTION_FAILED',
  'INSPECTION_DEFERRED',
  'REMEDIATION_CREATED',
  'REMEDIATION_CLOSED',
  'VIOLATION_RAISED',
  'VIOLATION_RESOLVED',
  'VIOLATION_DISMISSED',
  'FINE_ISSUED',
  'FINE_PAID',
  'FINE_PARTIALLY_PAID',
  'APPEAL_FILED',
  'APPEAL_DECIDED',
  'APPEAL_WITHDRAWN',
  'SLA_BREACH',
];

module.exports = (sequelize) => {
  const Notification = sequelize.define(
    'Notification',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      recipient_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      recipient_type: {
        type: DataTypes.STRING(30),
        allowNull: false,
      },
      event_type: {
        type: DataTypes.STRING(60),
        allowNull: false,
      },
      reference_id: {
        type: DataTypes.UUID,
        allowNull: true,
      },
      payload: {
        type: DataTypes.JSONB,
        defaultValue: {},
      },
      delivered_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'notifications',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );

  Notification.associate = (models) => {
    Notification.belongsTo(models.User, { foreignKey: 'recipient_id', as: 'recipient' });
  };

  return Notification;
};

module.exports.NOTIFICATION_EVENTS = NOTIFICATION_EVENTS;

// @staged 2026-01-07
