'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('appeals', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      appeal_type: { type: Sequelize.ENUM('PERMIT_DECISION', 'FINE'), allowNull: false },
      reference_id: { type: Sequelize.UUID, allowNull: false },
      appellant_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT' },
      filed_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      deadline_date: { type: Sequelize.DATEONLY, allowNull: false },
      grounds: { type: Sequelize.TEXT, allowNull: false },
      status: { type: Sequelize.ENUM('OPEN', 'DECIDED', 'WITHDRAWN'), defaultValue: 'OPEN' },
      adjudicator_id: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' } },
      outcome: { type: Sequelize.ENUM('UPHELD', 'REDUCED', 'DISMISSED'), allowNull: true },
      reduction_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: true },
      reduction_percentage: { type: Sequelize.DECIMAL(5, 2), allowNull: true },
      outcome_notes: { type: Sequelize.TEXT, allowNull: true },
      decided_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('appeals', ['reference_id', 'appeal_type']);
    await queryInterface.addIndex('appeals', ['status']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('appeals');
  },
};

// @staged 2026-03-04
