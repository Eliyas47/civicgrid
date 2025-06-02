'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/contractor.controller');

router.post('/', authenticate, requireRole('admin'), ctrl.registerContractor);
router.get('/', authenticate, ctrl.listContractors);
router.get('/:id', authenticate, ctrl.getContractor);
router.put('/:id', authenticate, requireRole('admin'), ctrl.updateContractor);

module.exports = router;
