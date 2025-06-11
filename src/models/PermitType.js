'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PermitType = sequelize.define(
    'PermitType',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      type_code: {
        type: DataTypes.STRING(20),
        allowNull: false,
        unique: true,
        validate: { notEmpty: true },
      },
      name: {
        type: DataTypes.STRING(100),
        allowNull: false,
        validate: { notEmpty: true },
      },
      validity_days: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 365,
        validate: { min: 1 },
      },
      appeal_window_days: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 14,
        validate: { min: 1 },
      },
      fine_category_multiplier: {
        type: DataTypes.DECIMAL(4, 2),
        allowNull: false,
        defaultValue: 1.0,
        validate: { min: 0.1 },
      },
      daily_interest_rate: {
        type: DataTypes.DECIMAL(6, 5),
        allowNull: false,
        defaultValue: 0.001,
        validate: { min: 0, max: 1 },
      },
      // Ordered list of stage names e.g. ["DOCUMENT_REVIEW","TECHNICAL_ASSESSMENT",...]
      stage_sequence: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [
          'DOCUMENT_REVIEW',
          'TECHNICAL_ASSESSMENT',
          'ZONING_CLEARANCE',
          'DIRECTOR_SIGN_OFF',
        ],
      },
      // Ordered list of {sequence, phase} e.g. [{sequence:1, phase:"FOUNDATION"},...]
      inspection_chain: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      // SLA targets in working days per stage e.g. {"DOCUMENT_REVIEW": 3, ...}
      sla_targets: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {
          DOCUMENT_REVIEW: 3,
          TECHNICAL_ASSESSMENT: 5,
          ZONING_CLEARANCE: 4,
          DIRECTOR_SIGN_OFF: 2,
        },
      },
      // Required document checklist per stage e.g. {"DOCUMENT_REVIEW": ["site_plan","ownership_proof"]}
      document_checklist: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: {},
      },
      // Surcharge rules array e.g. [{condition: "is_heritage_zone", type: "additive", amount: 5000}]
      surcharge_rules: {
        type: DataTypes.JSONB,
        allowNull: false,
        defaultValue: [],
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
    },
    {
      tableName: 'permit_types',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  PermitType.associate = (models) => {
    PermitType.hasMany(models.Permit, { foreignKey: 'permit_type_id', as: 'permits' });
    PermitType.hasMany(models.FeeSchedule, { foreignKey: 'permit_type_id', as: 'fee_schedules' });
  };

  return PermitType;
};

// @staged 2025-06-11
