'use strict';

module.exports = {
  async up(queryInterface, Sequelize) {
    await queryInterface.createTable('permit_documents', {
      id: { type: Sequelize.UUID, defaultValue: Sequelize.UUIDV4, primaryKey: true },
      permit_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'permits', key: 'id' }, onDelete: 'CASCADE' },
      document_type: { type: Sequelize.STRING(60), allowNull: false },
      filename: { type: Sequelize.STRING(255), allowNull: false },
      storage_reference: { type: Sequelize.TEXT, allowNull: false },
      uploader_id: { type: Sequelize.UUID, allowNull: false, references: { model: 'users', key: 'id' }, onDelete: 'RESTRICT' },
      checklist_stage: { type: Sequelize.STRING(40), allowNull: true },
      uploaded_at: { type: Sequelize.DATE, allowNull: false, defaultValue: Sequelize.NOW },
    });
    await queryInterface.addIndex('permit_documents', ['permit_id']);
  },
  async down(queryInterface) {
    await queryInterface.dropTable('permit_documents');
  },
};
