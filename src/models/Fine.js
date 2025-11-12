'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Fine = sequelize.define(
    'Fine',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      violation_id: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
        references: { model: 'violations', key: 'id' },
      },
      issued_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      grace_period_days: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 14,
        validate: { min: 0 },
      },
      grace_period_expiry: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      accrued_interest: {
        type: DataTypes.DECIMAL(12, 2),
        defaultValue: 0,
        validate: { min: 0 },
      },
      total_paid: {
        type: DataTypes.DECIMAL(12, 2),
        defaultValue: 0,
        validate: { min: 0 },
      },
      total_outstanding: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      status: {
        type: DataTypes.ENUM('UNPAID', 'PARTIAL', 'PAID', 'DISMISSED', 'UNDER_APPEAL'),
        defaultValue: 'UNPAID',
      },
      paid_in_full_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      // Tracks the last date accrual was run (for idempotency)
      last_accrual_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      // Appeal suspension tracking
      appeal_suspension_start: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
    },
    {
      tableName: 'fines',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Fine.associate = (models) => {
    Fine.belongsTo(models.Violation, { foreignKey: 'violation_id', as: 'violation' });
    Fine.hasMany(models.Appeal, {
      foreignKey: 'reference_id',
      constraints: false,
      scope: { appeal_type: 'FINE' },
      as: 'appeals',
    });
  };

  return Fine;
};

// @staged 2025-11-12
