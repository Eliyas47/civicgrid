'use strict';

const logger = require('../utils/logger');

/**
 * Custom application error class.
 * Carries an HTTP status code alongside the message.
 */
class AppError extends Error {
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Centralised Express error handler.
 * Must be registered as the last middleware in app.js.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational || false;

  // Log non-operational (unexpected) errors with full stack
  if (!isOperational || statusCode >= 500) {
    logger.error('Unhandled error', {
      message: err.message,
      stack: err.stack,
      method: req.method,
      path: req.path,
      actor_id: req.user ? req.user.id : null,
    });
  } else {
    logger.warn('Operational error', {
      message: err.message,
      statusCode,
      method: req.method,
      path: req.path,
      actor_id: req.user ? req.user.id : null,
    });
  }

  // Sequelize validation errors
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    const messages = err.errors ? err.errors.map((e) => e.message) : [err.message];
    return res.status(422).json({
      status: 'error',
      statusCode: 422,
      message: 'Validation error',
      errors: messages,
    });
  }

  if (err.name === 'SequelizeForeignKeyConstraintError') {
    return res.status(409).json({
      status: 'error',
      statusCode: 409,
      message: 'Referenced record does not exist.',
    });
  }

  return res.status(statusCode).json({
    status: 'error',
    statusCode,
    message: err.message || 'An unexpected error occurred.',
    ...(err.code && { code: err.code }),
    ...(process.env.NODE_ENV === 'development' && !isOperational && { stack: err.stack }),
  });
}

module.exports = { AppError, errorHandler };

// @staged 2025-07-08
