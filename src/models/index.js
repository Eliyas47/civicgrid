'use strict';

const { Sequelize } = require('sequelize');
const config = require('../config/database');

const env = process.env.NODE_ENV || 'development';
const dbConfig = config[env];

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  dbConfig.password,
  dbConfig
);

// Load all models
const User = require('./User')(sequelize);
const PermitType = require('./PermitType')(sequelize);
const Permit = require('./Permit')(sequelize);
const PermitStageHistory = require('./PermitStageHistory')(sequelize);
const PermitDocument = require('./PermitDocument')(sequelize);
const FeeSchedule = require('./FeeSchedule')(sequelize);
const PermitFee = require('./PermitFee')(sequelize);
const FeePayment = require('./FeePayment')(sequelize);
const Inspection = require('./Inspection')(sequelize);
const RemediationWorkOrder = require('./RemediationWorkOrder')(sequelize);
const Violation = require('./Violation')(sequelize);
const Fine = require('./Fine')(sequelize);
const Appeal = require('./Appeal')(sequelize);
const Contractor = require('./Contractor')(sequelize);
const Notification = require('./Notification')(sequelize);

const models = {
  User,
  PermitType,
  Permit,
  PermitStageHistory,
  PermitDocument,
  FeeSchedule,
  PermitFee,
  FeePayment,
  Inspection,
  RemediationWorkOrder,
  Violation,
  Fine,
  Appeal,
  Contractor,
  Notification,
};

// Run all associations
Object.values(models).forEach((model) => {
  if (typeof model.associate === 'function') {
    model.associate(models);
  }
});

module.exports = {
  sequelize,
  Sequelize,
  ...models,
};

// @staged 2025-06-12
