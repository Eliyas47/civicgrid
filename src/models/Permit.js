'use strict';

const { DataTypes } = require('sequelize');

const PERMIT_STATUSES = [
  'DOCUMENT_REVIEW',
  'TECHNICAL_ASSESSMENT',
  'ZONING_CLEARANCE',
  'DIRECTOR_SIGN_OFF',
  'APPROVED',
  'ACTIVE',
  'SUSPENDED',
  'REVOKED',
  'EXPIRED',
];

module.exports = (sequelize) => {
  const Permit = sequelize.define(
    'Permit',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      permit_number: {
        type: DataTypes.STRING(30),
        allowNull: false,
        unique: true,
      },
      permit_type_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'permit_types', key: 'id' },
      },
      applicant_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      contractor_id: {
        type: DataTypes.UUID,
        allowNull: true,
        references: { model: 'contractors', key: 'id' },
      },
      site_address: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      project_description: {
        type: DataTypes.TEXT,
        allowNull: false,
        validate: { notEmpty: true },
      },
      declared_valuation: {
        type: DataTypes.DECIMAL(15, 2),
        allowNull: false,
        validate: { min: 0 },
      },
      status: {
        type: DataTypes.ENUM(...PERMIT_STATUSES),
        allowNull: false,
        defaultValue: 'DOCUMENT_REVIEW',
      },
      current_stage: {
        type: DataTypes.STRING(40),
        allowNull: false,
        defaultValue: 'DOCUMENT_REVIEW',
      },
      // Flags an active enforcement hold from a CRITICAL violation
      enforcement_hold: {
        type: DataTypes.BOOLEAN,
        defaultValue: false,
      },
      issued_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      expiry_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      // Additional application metadata
      expected_start_date: {
        type: DataTypes.DATEONLY,
        allowNull: true,
      },
      suspension_reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
      revocation_reason: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: 'permits',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Permit.associate = (models) => {
    Permit.belongsTo(models.PermitType, { foreignKey: 'permit_type_id', as: 'permit_type' });
    Permit.belongsTo(models.User, { foreignKey: 'applicant_id', as: 'applicant' });
    Permit.belongsTo(models.Contractor, { foreignKey: 'contractor_id', as: 'contractor' });
    Permit.hasMany(models.PermitStageHistory, { foreignKey: 'permit_id', as: 'stage_history' });
    Permit.hasMany(models.PermitDocument, { foreignKey: 'permit_id', as: 'documents' });
    Permit.hasOne(models.PermitFee, { foreignKey: 'permit_id', as: 'fee' });
    Permit.hasMany(models.Inspection, { foreignKey: 'permit_id', as: 'inspections' });
    Permit.hasMany(models.Violation, { foreignKey: 'permit_id', as: 'violations' });
  };

  return Permit;
};

module.exports.PERMIT_STATUSES = PERMIT_STATUSES;
