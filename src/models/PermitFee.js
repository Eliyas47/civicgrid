'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PermitFee = sequelize.define(
    'PermitFee',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      permit_id: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
        references: { model: 'permits', key: 'id' },
      },
      issued_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      // JSON array of applied surcharges with amounts
      surcharges_applied: {
        type: DataTypes.JSONB,
        defaultValue: [],
      },
      exemption_rate: {
        type: DataTypes.DECIMAL(4, 3),
        defaultValue: 0,
        validate: { min: 0, max: 1 },
      },
      exemption_status: {
        type: DataTypes.ENUM('NONE', 'PENDING', 'APPROVED', 'REJECTED'),
        defaultValue: 'NONE',
      },
      exemption_category: {
        type: DataTypes.STRING(60),
        allowNull: true,
      },
      exemption_approved_by: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
      },
      final_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      total_paid: {
        type: DataTypes.DECIMAL(12, 2),
        defaultValue: 0,
        validate: { min: 0 },
      },
      outstanding_balance: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      payment_status: {
        type: DataTypes.ENUM('UNPAID', 'PARTIAL', 'PAID'),
        defaultValue: 'UNPAID',
      },
      // Full audit log of the fee calculation
      calculation_log: {
        type: DataTypes.JSONB,
        defaultValue: {},
      },
    },
    {
      tableName: 'permit_fees',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  PermitFee.associate = (models) => {
    PermitFee.belongsTo(models.Permit, { foreignKey: 'permit_id', as: 'permit' });
    PermitFee.hasMany(models.FeePayment, { foreignKey: 'permit_fee_id', as: 'payments' });
  };

  return PermitFee;
};

// @staged 2025-09-03
