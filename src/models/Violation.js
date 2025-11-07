'use strict';

const { DataTypes } = require('sequelize');

const VIOLATION_CATEGORIES = [
  'STRUCTURAL_DEVIATION',
  'SAFETY_HAZARD',
  'ENVIRONMENTAL',
  'UNPERMITTED_WORK',
  'DOCUMENTATION',
];

const SEVERITY_LEVELS = ['MINOR', 'MAJOR', 'CRITICAL'];

// Base fine amounts per category (ETB)
const CATEGORY_BASE_FINES = {
  STRUCTURAL_DEVIATION: 15000,
  SAFETY_HAZARD: 10000,
  ENVIRONMENTAL: 8000,
  UNPERMITTED_WORK: 20000,
  DOCUMENTATION: 2000,
};

// Fine multipliers per severity
const SEVERITY_MULTIPLIERS = {
  MINOR: 1.0,
  MAJOR: 2.0,
  CRITICAL: 4.0,
};

// Default fine multiplier per category (from SRS)
const CATEGORY_FINE_MULTIPLIERS = {
  STRUCTURAL_DEVIATION: 3.0,
  SAFETY_HAZARD: 2.5,
  ENVIRONMENTAL: 2.0,
  UNPERMITTED_WORK: 4.0,
  DOCUMENTATION: 1.0,
};

module.exports = (sequelize) => {
  const Violation = sequelize.define(
    'Violation',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      // nullable — site violation without a permit is allowed
      permit_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'permits', key: 'id' },
      },
      site_address: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      raised_by: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      violation_category: {
        type: DataTypes.ENUM(...VIOLATION_CATEGORIES),
        allowNull: false,
      },
      severity: {
        type: DataTypes.ENUM(...SEVERITY_LEVELS),
        allowNull: false,
      },
      description: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      site_evidence_reference: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      resolution_status: {
        type: DataTypes.ENUM('OPEN', 'UNDER_REVIEW', 'RESOLVED', 'APPEALED', 'DISMISSED'),
        defaultValue: 'OPEN',
      },
      resolved_by: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'users', key: 'id' },
      },
      resolved_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
      dismiss_justification: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: 'violations',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Violation.associate = (models) => {
    Violation.belongsTo(models.Permit, { foreignKey: 'permit_id', as: 'permit' });
    Violation.belongsTo(models.User, { foreignKey: 'raised_by', as: 'inspector' });
    Violation.belongsTo(models.User, { foreignKey: 'resolved_by', as: 'resolver' });
    Violation.hasOne(models.Fine, { foreignKey: 'violation_id', as: 'fine' });
  };

  return Violation;
};

module.exports.VIOLATION_CATEGORIES = VIOLATION_CATEGORIES;
module.exports.SEVERITY_LEVELS = SEVERITY_LEVELS;
module.exports.CATEGORY_BASE_FINES = CATEGORY_BASE_FINES;
module.exports.SEVERITY_MULTIPLIERS = SEVERITY_MULTIPLIERS;
module.exports.CATEGORY_FINE_MULTIPLIERS = CATEGORY_FINE_MULTIPLIERS;

// @staged 2025-11-07
