'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const RemediationWorkOrder = sequelize.define(
    'RemediationWorkOrder',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      inspection_id: {
        type: DataTypes.UUID,
        allowNull: false,
        unique: true,
        references: { model: 'inspections', key: 'id' },
      },
      permit_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'permits', key: 'id' },
      },
      deficiency_description: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      required_actions: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      compliance_deadline: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      status: {
        type: DataTypes.ENUM('OPEN', 'SUBMITTED', 'CLOSED'),
        defaultValue: 'OPEN',
      },
      // Completion report submitted by permit holder
      completion_report: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      completion_submitted_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      closed_by: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
      },
      closed_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'remediation_work_orders',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  RemediationWorkOrder.associate = (models) => {
    RemediationWorkOrder.belongsTo(models.Inspection, {
      foreignKey: 'inspection_id',
      as: 'inspection',
    });
    RemediationWorkOrder.belongsTo(models.Permit, { foreignKey: 'permit_id', as: 'permit' });
    RemediationWorkOrder.belongsTo(models.User, { foreignKey: 'closed_by', as: 'closer' });
  };

  return RemediationWorkOrder;
};

// @staged 2025-10-08
