'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('fee_payments', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_fee_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permit_fees', key: 'id' }, onDelete: 'CASCADE' },
      amount_paid: { type: Sequelize.DECIMAL(12, 2), allowNull: false },
      payment_reference: { type: Sequelize.STRING(100), allowNull: false },
      payment_channel: { type: Sequelize.STRING(40), allowNull: false, defaultValue: 'BANK_TRANSFER' },
      payment_date: { type: Sequelize.DATEONLY, allowNull: false },
      recorded_by: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('fee_payments');
  },
};
