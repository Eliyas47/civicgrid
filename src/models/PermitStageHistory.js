'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PermitStageHistory = sequelize.define(
    'PermitStageHistory',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      permit_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'permits', key: 'id' },
      },
      from_stage: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      to_stage: {
        type: DataTypes.STRING(40),
        allowNull: false,
      },
      officer_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      sla_breached: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: 'permit_stage_history',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: false, // immutable — no updates
      hooks: {
        beforeUpdate: () => {
          throw new Error('PermitStageHistory records are immutable.');
        },
        beforeDestroy: () => {
          throw new Error('PermitStageHistory records cannot be deleted.');
        },
      },
    }
  );

  PermitStageHistory.associate = (models) => {
    PermitStageHistory.belongsTo(models.Permit, { foreignKey: 'permit_id', as: 'permit' });
    PermitStageHistory.belongsTo(models.User, { foreignKey: 'officer_id', as: 'officer' });
  };

  return PermitStageHistory;
};

// @staged 2025-07-09
