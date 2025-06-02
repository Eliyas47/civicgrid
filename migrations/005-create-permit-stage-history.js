'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('permit_stage_history', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permits', key: 'id' }, onDelete: 'CASCADE' },
      from_stage: { type: Sequelize.STRING(40), allowNull: false },
      to_stage: { type: Sequelize.STRING(40), allowNull: false },
      officer_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT' },
      sla_breached: { type: Sequelize.BOOLEAN, defaultValue: false },
      notes: { type: Sequelize.TEXT, allowNull: true },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('permit_stage_history', ['permit_id']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('permit_stage_history');
  },
};
