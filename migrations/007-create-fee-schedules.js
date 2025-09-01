'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('fee_schedules', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_type_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permit_types', key: 'id' }, onDelete: 'CASCADE' },
      lower_bound: { type: Sequelize.DECIMAL(15, 2), allowNull: false },
      upper_bound: { type: Sequelize.DECIMAL(15, 2), allowNull: true },
      base_amount: { type: Sequelize.DECIMAL(10, 2), allowNull: false },
      rate_per_unit: { type: Sequelize.DECIMAL(8, 6), allowNull: false },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('fee_schedules', ['permit_type_id']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('fee_schedules');
  },
};

// @staged 2025-09-01
