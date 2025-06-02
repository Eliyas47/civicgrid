'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/fine.controller');

router.get('/reconciliation', authenticate, requireRole('supervisor', 'admin'), ctrl.reconciliation);
router.get('/', authenticate, requireRole('supervisor', 'admin'), ctrl.listFines);
router.get('/:id', authenticate, ctrl.getFine);
router.post('/:id/pay', authenticate, requireRole('applicant', 'contractor', 'admin'), ctrl.payFine);

module.exports = router;
