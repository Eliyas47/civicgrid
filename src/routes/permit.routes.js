'use strict';

const router = require('express').Router();
const { authenticate } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const ctrl = require('../controllers/permit.controller');

router.post('/', authenticate, requireRole('applicant', 'contractor'), ctrl.submitApplication);
router.get('/', authenticate, requireRole('permit_officer', 'supervisor', 'admin'), ctrl.listPermits);
router.get('/my', authenticate, requireRole('applicant', 'contractor'), ctrl.listMyPermits);
router.get('/:id', authenticate, ctrl.getPermit);
router.post('/:id/advance', authenticate, requireRole('permit_officer', 'supervisor'), ctrl.advanceStage);
router.post('/:id/reject', authenticate, requireRole('permit_officer', 'supervisor'), ctrl.rejectStage);
router.post('/:id/issue', authenticate, requireRole('permit_officer'), ctrl.issuePermit);
router.post('/:id/suspend', authenticate, requireRole('supervisor'), ctrl.suspendPermit);
router.post('/:id/reinstate', authenticate, requireRole('supervisor'), ctrl.reinstatePermit);
router.post('/:id/revoke', authenticate, requireRole('supervisor'), ctrl.revokePermit);
router.get('/:id/history', authenticate, ctrl.getHistory);
router.get('/:id/documents', authenticate, ctrl.getDocuments);
router.post('/:id/documents', authenticate, requireRole('applicant', 'contractor'), ctrl.uploadDocument);
router.get('/:id/fee', authenticate, ctrl.getFee);
router.post('/:id/fee/pay', authenticate, requireRole('applicant', 'contractor', 'admin'), ctrl.payFee);
router.post('/:id/fee/exemption', authenticate, requireRole('applicant'), ctrl.claimExemption);
router.post('/:id/fee/exemption/approve', authenticate, requireRole('supervisor'), ctrl.approveExemption);

module.exports = router;

// @staged 2025-07-07
