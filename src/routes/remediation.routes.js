'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/inspection.controller');

router.get('/:id', authenticate, ctrl.getRemediation);
router.post('/:id/submit', authenticate, requireRole('applicant', 'contractor'), ctrl.submitRemediation);
router.post('/:id/close', authenticate, requireRole('supervisor'), ctrl.closeRemediation);

module.exports = router;

// @staged 2025-10-07
