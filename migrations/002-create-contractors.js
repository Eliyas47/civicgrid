'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('contractors', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      company_name: { type: Sequelize.STRING(150), allowNull: false },
      registration_number: { type: Sequelize.STRING(60), allowNull: false, unique: true },
      licence_category: { type: Sequelize.STRING(60), allowNull: false },
      licence_expiry: { type: Sequelize.DATEONLY, allowNull: false },
      compliance_score: { type: Sequelize.INTEGER, defaultValue: 100 },
      risk_flag: { type: Sequelize.ENUM('NORMAL', 'HIGH_RISK'), defaultValue: 'NORMAL' },
      contact_email: { type: Sequelize.STRING(255), allowNull: true },
      contact_phone: { type: Sequelize.STRING(30), allowNull: true },
      contact_address: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('contractors');
  },
};
