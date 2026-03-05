'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('notifications', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      recipient_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'CASCADE' },
      recipient_type: { type: Sequelize.STRING(30), allowNull: false },
      event_type: { type: Sequelize.STRING(60), allowNull: false },
      reference_id: { type: Sequelize.UUID, allowNull: true },
      payload: { type: Sequelize.JSONB, defaultValue: '{}' },
      created_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
      delivered_at: { type: Sequelize.DATE, allowNull: true },
    });
    await queryInterface.addIndex('notifications', ['recipient_id', 'delivered_at']);
    await queryInterface.addIndex('notifications', ['event_type']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('notifications');
  },
};

// @staged 2026-03-05
