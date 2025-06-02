'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/permitType.controller');

router.get('/', authenticate, ctrl.listPermitTypes);
router.post('/', authenticate, requireRole('admin'), ctrl.createPermitType);
router.get('/:id', authenticate, ctrl.getPermitType);
router.put('/:id', authenticate, requireRole('admin'), ctrl.updatePermitType);

module.exports = router;
