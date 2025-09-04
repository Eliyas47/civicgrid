'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const FeeSchedule = sequelize.define(
    'FeeSchedule',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      permit_type_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'permit_types', key: 'id' },
      },
      lower_bound: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      // null means open-ended highest bracket
      upper_bound: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: true,
      },
      base_amount: {
        type: DataTypes.DECIMAL(10, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      rate_per_unit: {
        type: DataTypes.DECIMAL(8, 6),
        allowNull: false,
        validate: { min: 0 },
      },
    },
    {
      tableName: 'fee_schedules',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  FeeSchedule.associate = (models) => {
    FeeSchedule.belongsTo(models.PermitType, {
      foreignKey: 'permit_type_id',
      as: 'permit_type',
    });
  };

  return FeeSchedule;
};

// @staged 2025-09-04
