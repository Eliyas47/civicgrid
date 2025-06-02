'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('permit_fees', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_id: { type: Sequelize.UUID, allowNull: false, unique: true, references: { model: 'permits', key: 'id' }, onDelete: 'CASCADE' },
      issued_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      surcharges_applied: { type: Sequelize.JSONB, defaultValue: '[]' },
      exemption_rate: { type: Sequelize.DECIMAL(4, 3), defaultValue: 0 },
      exemption_status: { type: Sequelize.ENUM('NONE', 'PENDING', 'APPROVED', 'REJECTED'), defaultValue: 'NONE' },
      exemption_category: { type: Sequelize.STRING(60), allowNull: true },
      exemption_approved_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' } },
      final_amount: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      total_paid: { type: Sequelize.DECIMAL(12, 2), defaultValue: 0 },
      outstanding_balance: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      payment_status: { type: Sequelize.ENUM('UNPAID', 'PARTIAL', 'PAID'), defaultValue: 'UNPAID' },
      calculation_log: { type: Sequelize.JSONB, defaultValue: '{}' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('permit_fees');
  },
};
