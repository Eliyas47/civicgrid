'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('inspections', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permits', key: 'id' }, onDelete: 'CASCADE' },
      sequence: { type: Sequelize.INTEGER, allowNull: false },
      phase: { type: Sequelize.STRING(40), allowNull: false },
      status: { type: Sequelize.ENUM('PENDING','SCHEDULED','PASSED','FAILED','DEFERRED','SKIPPED'), defaultValue: 'PENDING' },
      inspector_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' }, onDelete: 'SET NULL' },
      scheduled_date: { type: Sequelize.DATEONLY, allowNull: true },
      outcome_date: { type: Sequelize.DATEONLY, allowNull: true },
      outcome_notes: { type: Sequelize.TEXT, allowNull: true },
      scheduling_window_opens: { type: Sequelize.DATEONLY, allowNull: true },
      skip_justification: { type: Sequelize.TEXT, allowNull: true },
      skipped_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' } },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('inspections', ['permit_id', 'sequence']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('inspections');
  },
};

// @staged 2025-10-01
