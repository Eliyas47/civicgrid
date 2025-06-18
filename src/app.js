'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const logger = require('./utils/logger');
const { errorHandler } = require('./middleware/error.middleware');

// Routes
const authRoutes = require('./routes/auth.routes');
const permitTypeRoutes = require('./routes/permitType.routes');
const permitRoutes = require('./routes/permit.routes');
const inspectionRoutes = require('./routes/inspection.routes');
const remediationRoutes = require('./routes/remediation.routes');
const violationRoutes = require('./routes/violation.routes');
const fineRoutes = require('./routes/fine.routes');
const appealRoutes = require('./routes/appeal.routes');
const contractorRoutes = require('./routes/contractor.routes');
const analyticsRoutes = require('./routes/analytics.routes');

function createApp() {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS
  app.use(
    cors({
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  // Compression
  app.use(compression());

  // Body parsing
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // HTTP request logging (skip in test)
  if (process.env.NODE_ENV !== 'test') {
    app.use(
      morgan('combined', {
        stream: {
          write: (msg) => logger.info(msg.trim(), { source: 'http' }),
        },
      })
    );
  }

  // Rate limiting
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 500,
    standardHeaders: true,
    legacyHeaders: false,
    message: { status: 'error', message: 'Too many requests. Please try again later.' },
  });
  app.use('/api/', limiter);

  // Health check (unauthenticated)
  app.get('/health', (_req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // API routes
  const v1 = '/api/v1';
  app.use(`${v1}/auth`, authRoutes);
  app.use(`${v1}/permit-types`, permitTypeRoutes);
  app.use(`${v1}/permits`, permitRoutes);
  app.use(`${v1}/permits/:id/inspections`, inspectionRoutes);
  app.use(`${v1}/remediation`, remediationRoutes);
  app.use(`${v1}/violations`, violationRoutes);
  app.use(`${v1}/fines`, fineRoutes);
  app.use(`${v1}/appeals`, appealRoutes);
  app.use(`${v1}/contractors`, contractorRoutes);
  app.use(`${v1}/analytics`, analyticsRoutes);

  // Notifications polling endpoint
  app.get(`${v1}/notifications/pending`, require('./middleware/auth.middleware').authenticate, require('./controllers/analytics.controller').getPendingNotifications);

  // 404 handler
  app.use((_req, res) => {
    res.status(404).json({ status: 'error', message: 'Endpoint not found.' });
  });

  // Centralised error handler (must be last)
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };

// @staged 2025-06-18
