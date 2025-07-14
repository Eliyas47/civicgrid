'use strict';

const { AppError } = require('./error.middleware');

/**
 * Joi validation middleware factory.
 * @param {object} schema - Joi schema object with optional body/query/params keys
 * @returns {Function} Express middleware
 */
function validate(schema) {
  return (req, res, next) => {
    const errors = [];

    if (schema.body) {
      const { error } = schema.body.validate(req.body, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map((d) => d.message));
      }
    }

    if (schema.query) {
      const { error } = schema.query.validate(req.query, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map((d) => d.message));
      }
    }

    if (schema.params) {
      const { error } = schema.params.validate(req.params, { abortEarly: false });
      if (error) {
        errors.push(...error.details.map((d) => d.message));
      }
    }

    if (errors.length > 0) {
      return next(new AppError(`Validation failed: ${errors.join('; ')}`, 422));
    }

    return next();
  };
}

module.exports = { validate };

// @staged 2025-07-14
