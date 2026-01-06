'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Contractor = sequelize.define(
    'Contractor',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      company_name: {
        type: DataTypes.STRING(150),
        allowNull: false,
        validate: { notEmpty: true },
      },
      registration_number: {
        type: DataTypes.STRING(60),
        allowNull: false,
        unique: true,
        validate: { notEmpty: true },
      },
      licence_category: {
        type: DataTypes.STRING(60),
        allowNull: false,
      },
      licence_expiry: {
        type: DataTypes.DATEONLY,
        allowNull: false,
      },
      compliance_score: {
        type: DataTypes.INTEGER,
        defaultValue: 100,
        validate: { min: 0, max: 100 },
      },
      risk_flag: {
        type: DataTypes.ENUM('NORMAL', 'HIGH_RISK'),
        defaultValue: 'NORMAL',
      },
      contact_email: {
        type: DataTypes.STRING(255),
        allowNull: true,
        validate: { isEmail: true },
      },
      contact_phone: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      contact_address: {
        type: DataTypes.TEXT,
        allowNull: true,
      },
    },
    {
      tableName: 'contractors',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  Contractor.associate = (models) => {
    Contractor.hasMany(models.Permit, { foreignKey: 'contractor_id', as: 'permits' });
  };

  return Contractor;
};

// @staged 2026-01-06
