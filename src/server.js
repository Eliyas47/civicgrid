'use strict';

require('./config/env');
const { createApp } = require('./app');
const { sequelize } = require('./models');
const { scheduleNightlyJob } = require('./jobs/nightly.job');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 3000;

async function start() {
  try {
    // Test DB connection
    await sequelize.authenticate();
    logger.info('Database connection established.');

    const app = createApp();

    const server = app.listen(PORT, () => {
      logger.info(`CivicGrid API running on port ${PORT}`, {
        env: process.env.NODE_ENV,
        port: PORT,
      });
    });

    // Schedule nightly background jobs
    if (process.env.NODE_ENV !== 'test') {
      scheduleNightlyJob();
    }

    // Graceful shutdown
    const shutdown = async (signal) => {
      logger.info(`${signal} received — shutting down gracefully`);
      server.close(async () => {
        await sequelize.close();
        logger.info('Database connection closed.');
        process.exit(0);
      });
    };

    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGINT', () => shutdown('SIGINT'));
  } catch (err) {
    logger.error('Failed to start server', { error: err.message, stack: err.stack });
    process.exit(1);
  }
}

start();

// @staged 2025-07-10
