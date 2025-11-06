'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/violation.controller');

router.post('/', authenticate, requireRole('inspector'), ctrl.raiseViolation);
router.get('/', authenticate, requireRole('permit_officer', 'supervisor', 'admin'), ctrl.listViolations);
router.get('/:id', authenticate, ctrl.getViolation);
router.post('/:id/resolve', authenticate, requireRole('inspector'), ctrl.resolveViolation);
router.post('/:id/dismiss', authenticate, requireRole('supervisor'), ctrl.dismissViolation);

module.exports = router;

// @staged 2025-11-06
