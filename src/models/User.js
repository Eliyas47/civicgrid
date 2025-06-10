'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const User = sequelize.define(
    'User',
    {
      id: {
        type: DataTypes.UUID,
        defaultValue: DataTypes.UUIDV4,
        primaryKey: true,
      },
      full_name: {
        type: DataTypes.STRING(150),
        allowNull: false,
        validate: { notEmpty: true, len: [2, 150] },
      },
      email: {
        type: DataTypes.STRING(255),
        allowNull: false,
        unique: true,
        validate: { isEmail: true },
      },
      password_hash: {
        type: DataTypes.STRING(255),
        allowNull: false,
      },
      role: {
        type: DataTypes.ENUM(
          'applicant',
          'contractor',
          'inspector',
          'permit_officer',
          'supervisor',
          'adjudicator',
          'admin'
        ),
        allowNull: false,
        defaultValue: 'applicant',
      },
      phone_number: {
        type: DataTypes.STRING(30),
        allowNull: true,
      },
      is_active: {
        type: DataTypes.BOOLEAN,
        defaultValue: true,
      },
      last_login_at: {
        type: DataTypes.DATE,
        allowNull: true,
      },
    },
    {
      tableName: 'users',
      underscored: true,
      timestamps: true,
      createdAt: 'created_at',
      updatedAt: 'updated_at',
    }
  );

  User.associate = (models) => {
    User.hasMany(models.Permit, { foreignKey: 'applicant_id', as: 'permits' });
    User.hasMany(models.PermitStageHistory, { foreignKey: 'officer_id', as: 'stage_actions' });
    User.hasMany(models.Violation, { foreignKey: 'raised_by', as: 'raised_violations' });
    User.hasMany(models.Appeal, { foreignKey: 'appellant_id', as: 'appeals' });
    User.hasMany(models.Notification, { foreignKey: 'recipient_id', as: 'notifications' });
  };

  return User;
};

// @staged 2025-06-10
