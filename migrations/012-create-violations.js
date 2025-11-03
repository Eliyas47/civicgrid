'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('violations', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'permits', key: 'id' }, onDelete: 'SET NULL' },
      site_address: { type: Sequelize.TEXT, allowNull: false },
      raised_by: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT' },
      violation_category: { type: Sequelize.ENUM('STRUCTURAL_DEVIATION','SAFETY_HAZARD','ENVIRONMENTAL','UNPERMITTED_WORK','DOCUMENTATION'), allowNull: false },
      severity: { type: Sequelize.ENUM('MINOR','MAJOR','CRITICAL'), allowNull: false },
      description: { type: Sequelize.TEXT, allowNull: false },
      site_evidence_reference: { type: Sequelize.TEXT, allowNull: true },
      resolution_status: { type: Sequelize.ENUM('OPEN','UNDER_REVIEW','RESOLVED','APPEALED','DISMISSED'), defaultValue: 'OPEN' },
      resolved_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' } },
      resolved_at: { type: Sequelize.DATE, allowNull: true },
      dismiss_justification: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('violations', ['permit_id']);
    await queryInterface.addIndex('violations', ['severity', 'resolution_status']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('violations');
  },
};

// @staged 2025-11-03
