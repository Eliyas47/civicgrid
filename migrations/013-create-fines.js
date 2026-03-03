'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('fines', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      violation_id: { type: Sequelize.UUID, allowNull: false, unique: true, references: { model: 'violations', key: 'id' }, onDelete: 'CASCADE' },
      issued_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      grace_period_days: { type: Sequelize.INTEGER, allowNull: false, defaultValue: 14 },
      grace_period_expiry: { type: Sequelize.DATEONLY, allowNull: false },
      accrued_interest: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      total_paid: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      total_outstanding: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      status: { type: Sequelize.ENUM('UNPAID','PARTIAL','PAID','DISMISSED','UNDER_APPEAL'), defaultValue: 'UNPAID' },
      paid_in_full_date: { type: Sequelize.DATEONLY, allowNull: true },
      last_accrual_date: { type: Sequelize.DATEONLY, allowNull: true },
      appeal_suspension_start: { type: Sequelize.DATEONLY, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('fines', ['status', 'grace_period_expiry']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('fines');
  },
};

// @staged 2026-03-03
