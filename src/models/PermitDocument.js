'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const PermitDocument = sequelize.define(
    'PermitDocument',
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
      document_type: {
        type: DataTypes.STRING(60),
        allowNull: false,
        validate: { notEmpty: true },
      },
      filename: {
        type: DataTypes.STRING(255),
        allowNull: false,
        validate: { notEmpty: true },
      },
      storage_reference: {
        type: DataTypes.TEXT,
        allowNull: false,
      },
      uploader_id: {
        type: DataTypes.UUID,
        allowNull: false,
        references: { model: 'users', key: 'id' },
      },
      uploaded_at: {
        type: DataTypes.DATE,
        defaultValue: DataTypes.NOW,
      },
      // Which checklist stage this document satisfies
      checklist_stage: {
        type: DataTypes.STRING(40),
        allowNull: true,
      },
    },
    {
      tableName: 'permit_documents',
      underscored: true,
      timestamps: false,
    }
  );

  PermitDocument.associate = (models) => {
    PermitDocument.belongsTo(models.Permit, { foreignKey: 'permit_id', as: 'permit' });
    PermitDocument.belongsTo(models.User, { foreignKey: 'uploader_id', as: 'uploader' });
  };

  return PermitDocument;
};
