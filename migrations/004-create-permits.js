'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('permits', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_number: { type: Sequelize.STRING(30), allowNull: false, unique: true },
      permit_type_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permit_types', key: 'id' }, onDelete: 'RESTRICT' },
      applicant_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT' },
      contractor_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'contractors', key: 'id' }, onDelete: 'SET NULL' },
      site_address: { type: Sequelize.TEXT, allowNull: false },
      project_description: { type: Sequelize.TEXT, allowNull: false },
      declared_valuation: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      status: {
        type: Sequelize.ENUM('DOCUMENT_REVIEW','TECHNICAL_ASSESSMENT','ZONING_CLEARANCE','DIRECTOR_SIGN_OFF','APPROVED','ACTIVE','SUSPENDED','REVOKED','EXPIRED'),
        allowNull: false,
        defaultValue: 'DOCUMENT_REVIEW',
      },
      current_stage: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'DOCUMENT_REVIEW' },
      enforcement_hold: { type: Sequelize.BOOLEAN, defaultValue: false },
      issued_date: { type: Sequelize.DATEONLY, allowNull: true },
      expiry_date: { type: Sequelize.DATEONLY, allowNull: true },
      expected_start_date: { type: Sequelize.DATEONLY, allowNull: true },
      suspension_reason: { type: Sequelize.TEXT, allowNull: true },
      revocation_reason: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('permits', ['applicant_id']);
    await queryInterface.addIndex('permits', ['status']);
    await queryInterface.addIndex('permits', ['permit_type_id']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('permits');
  },
};

// @staged 2025-07-01
