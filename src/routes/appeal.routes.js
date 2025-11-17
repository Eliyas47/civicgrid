'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/appeal.controller');

router.post('/', authenticate, requireRole('applicant', 'contractor'), ctrl.fileAppeal);
router.get('/', authenticate, requireRole('adjudicator', 'supervisor', 'admin'), ctrl.listAppeals);
router.get('/:id', authenticate, ctrl.getAppeal);
router.post('/:id/decide', authenticate, requireRole('adjudicator'), ctrl.decide);
router.post('/:id/withdraw', authenticate, requireRole('applicant', 'contractor'), ctrl.withdraw);

module.exports = router;

// @staged 2025-11-17
