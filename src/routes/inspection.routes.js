'use strict';

const router = require('express').Router({ mergeParams: true });
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/inspection.controller');

// Mounted at /permits/:id/inspections
router.get('/', authenticate, ctrl.getInspections);
router.post('/:seq/schedule', authenticate, requireRole('applicant', 'contractor'), ctrl.scheduleInspection);
router.post('/:seq/outcome', authenticate, requireRole('inspector'), ctrl.recordOutcome);
router.post('/:seq/skip', authenticate, requireRole('supervisor'), ctrl.skipInspection);

module.exports = router;

// @staged 2025-10-06
