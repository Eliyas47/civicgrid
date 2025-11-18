'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Appeal = sequelize.define(
    'Appeal',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      appeal_type: {
        type: DataTypes.ENUM('PERMIT_DECISION', 'FINE'),
        allowNull: false,
      },
      // permit_id or fine_id depending on appeal_type
      reference_id: {
        type: DataTypes.UUID,
        allowNull: false,
      },
      appellant_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      filed_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      deadline_date: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      grounds: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      status: {
        type: DataTypes.ENUM('OPEN', 'DECIDED', 'WITHDRAWN'),
        defaultValue: 'OPEN',
      },
      adjudicator_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
      },
      outcome: {
        type: DataTypes.ENUM('UPHELD', 'REDUCED', 'DISMISSED'),
        allowNull: true,
      },
      // For REDUCED outcome: amount or percentage reduction
      reduction_amount: {
        type: DataTypes.DECIMAL(12, 2),
        allowNull: true,
      },
      reduction_percentage: {
        type: DataTypes.DECIMAL(5, 2),
        allowNull: true,
      },
      outcome_notes: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      decided_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'appeals',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Appeal.associate = (models) => {
    Appeal.belongsTo(models.User, { foreignKey: 'appellant_id', as: 'appellant' });
    Appeal.belongsTo(models.User, { foreignKey: 'adjudicator_id', as: 'adjudicator' });
  };

  return Appeal;
};

// @staged 2025-11-18
