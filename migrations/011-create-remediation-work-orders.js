'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('remediation_work_orders', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      inspection_id: { type: Sequelize.UUID, allowNull: false, unique: true, references: { model: 'inspections', key: 'id' }, onDelete: 'CASCADE' },
      permit_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permits', key: 'id' }, onDelete: 'CASCADE' },
      deficiency_description: { type: Sequelize.TEXT, allowNull: false },
      required_actions: { type: Sequelize.TEXT, allowNull: false },
      compliance_deadline: { type: Sequelize.DATEONLY, allowNull: false },
      status: { type: Sequelize.ENUM('OPEN', 'SUBMITTED', 'CLOSED'), defaultValue: 'OPEN' },
      completion_report: { type: Sequelize.TEXT, allowNull: true },
      completion_submitted_at: { type: Sequelize.DATE, allowNull: true },
      closed_by: { type: Sequelize.UUID, allowNull: true, references: { model: 'users', key: 'id' } },
      closed_at: { type: Sequelize.DATE, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      updated_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
  },
  async down(queryInterface) {
    await queryInterface.dropTable('remediation_work_orders');
  },
};
