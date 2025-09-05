'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const FeePayment = sequelize.define(
    'FeePayment',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      permit_fee_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'permit_fees', key: 'id' },
      },
      amount_paid: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: false,
        validate: { min: 0.01 },
      },
      payment_reference: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: { notEmpty: true },
      },
      payment_channel: {
        type: DataTypes.STRING(40),
        allowNull: false,
        defaultValue: 'BANK_TRANSFER',
      },
      payment_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      recorded_by: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
    },
    {
      tableName: 'fee_payments',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false,
    }
  );

  FeePayment.associate = (models) => {
    FeePayment.belongsTo(models.PermitFee, { foreignKey: 'permit_fee_id', as: 'permit_fee' });
    FeePayment.belongsTo(models.User, { foreignKey: 'recorded_by', as: 'recorder' });
  };

  return FeePayment;
};

// @staged 2025-09-05
