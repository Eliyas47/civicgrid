'use strict';

const { AppError } = require('./error.middleware');

const ROLES = {
  APPLICANT: 'applicant',
  CONTRACTOR: 'contractor',
  INSPECTOR: 'inspector',
  PERMIT_OFFICER: 'permit_officer',
  SUPERVISOR: 'supervisor',
  ADJUDICATOR: 'adjudicator',
  ADMIN: 'admin',
};

/**
 * Role hierarchy — higher roles inherit permissions of lower roles where applicable.
 * admin has all permissions.
 */
const ROLE_HIERARCHY = {
  [ROLES.ADMIN]: 100,
  [ROLES.SUPERVISOR]: 80,
  [ROLES.ADJUDICATOR]: 70,
  [ROLES.PERMIT_OFFICER]: 60,
  [ROLES.INSPECTOR]: 50,
  [ROLES.CONTRACTOR]: 30,
  [ROLES.APPLICANT]: 20,
};

/**
 * Middleware factory — restricts endpoint to one or more roles.
 * @param {...string} allowedRoles
 * @returns {Function} Express middleware
 */
function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401));
    }

    const userRole = req.user.role;

    // Admin always passes
    if (userRole === ROLES.ADMIN) {
      return next();
    }

    if (!allowedRoles.includes(userRole)) {
      return next(
        new AppError(
          `Access denied. Required role(s): ${allowedRoles.join(', ')}. Your role: ${userRole}`,
          403
        )
      );
    }

    return next();
  };
}

/**
 * Checks if a user has at least one of the given roles (for service-layer checks).
 * @param {string} userRole
 * @param {string[]} allowedRoles
 * @returns {boolean}
 */
function hasRole(userRole, allowedRoles) {
  if (userRole === ROLES.ADMIN) {
    return true;
  }
  return allowedRoles.includes(userRole);
}

module.exports = { requireRole, hasRole, ROLES };

// @staged 2025-06-09
