'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/analytics.controller');

router.get('/permits', authenticate, requireRole('supervisor', 'admin'), ctrl.permitThroughput);
router.get('/stages', authenticate, requireRole('supervisor', 'admin'), ctrl.stageBotleneck);
router.get('/violations', authenticate, requireRole('supervisor', 'admin'), ctrl.violationFrequency);
router.get('/fines', authenticate, requireRole('supervisor', 'admin'), ctrl.fineRevenue);
router.get('/inspections', authenticate, requireRole('supervisor', 'admin'), ctrl.inspectionPassRate);
router.get('/officers', authenticate, requireRole('supervisor', 'admin'), ctrl.officerWorkload);

module.exports = router;

// @staged 2025-09-08
