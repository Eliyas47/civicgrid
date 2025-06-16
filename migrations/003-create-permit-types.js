'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('permit_types', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      type_code: { type: Sequelize.STRING(20), allowNull: false, unique: true },
      name: { type: Sequelize.STRING(100), allowNull: false },
      validity_days: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 365 },
      appeal_window_days: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 14 },
      fine_category_multiplier: { type: Sequelize.DECIMAL(4, 2), allowNull: false, defaultValue: 1.0 },
      daily_interest_rate: { type: Sequelize.DECIMAL(6, 5), allowNull: false, defaultValue: 0.001 },
      stage_sequence: { type: Sequelize.JSONB, allowNull: false },
      inspection_chain: { type: Sequelize.JSONB, allowNull: false, defaultValue: '[]' },
      sla_targets: { type: Sequelize.JSONB, allowNull: false, defaultValue: '{}' },
      document_checklist: { type: Sequelize.JSONB, allowNull: false, defaultValue: '{}' },
      surcharge_rules: { type: Sequelize.JSONB, allowNull: false, defaultValue: '[]' },
      is_active: { type: Sequelize.BOOLEAN, defaultValue: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('permit_types');
  },
};

// @staged 2025-06-16
