'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Inspection = sequelize.define(
    'Inspection',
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
      sequence: {
        type: DataTypes.INTEGER,
        allowNull: false,
        validate: { min: 1 },
      },
      phase: {
        type: DataTypes.STRING(40),
        allowNull: false,
        validate: { notEmpty: true },
      },
      status: {
        type: DataTypes.ENUM('PENDING', 'SCHEDULED', 'PASSED', 'FAILED', 'DEFERRED', 'SKIPPED'),
        allowNull: false,
        defaultValue: 'PENDING',
      },
      inspector_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
      },
      scheduled_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      outcome_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      outcome_notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      // Date from which scheduling is permitted (null = locked)
      scheduling_window_opens: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      skip_justification: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      skipped_by: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
      },
    },
    {
      tableName: 'inspections',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Inspection.associate = (models) => {
    Inspection.belongsTo(models.Permit, { foreignKey: 'permit_id', as: 'permit' });
    Inspection.belongsTo(models.User, { foreignKey: 'inspector_id', as: 'inspector' });
    Inspection.hasOne(models.RemediationWorkOrder, {
      foreignKey: 'inspection_id',
      as: 'remediation',
    });
  };

  return Inspection;
};

// @staged 2025-10-09
