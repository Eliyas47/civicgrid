'use strict';

const permitService = require('../services/permit.service');
const feeService = require('../services/feeCalculation.service');

async function submitApplication(req, res, next) {
  try {
    const result = await permitService.submitApplication(req.user.id, req.body);
    const response = { status: 'success', data: { permit: result.permit } };
    if (result.warning) {
      response.warning = result.warning;
    }
    return res.status(201).json(response);
  } catch (err) {
    return next(err);
  }
}

async function listPermits(req, res, next) {
  try {
    const result = await permitService.listPermits(req.query);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function listMyPermits(req, res, next) {
  try {
    const result = await permitService.listMyPermits(req.user.id, req.query);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function getPermit(req, res, next) {
  try {
    const permit = await permitService.getPermitById(req.params.id);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function advanceStage(req, res, next) {
  try {
    const permit = await permitService.advanceStage(req.params.id, req.user.id, req.body.notes);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function rejectStage(req, res, next) {
  try {
    const permit = await permitService.rejectStage(req.params.id, req.user.id, req.body.reason);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function issuePermit(req, res, next) {
  try {
    const permit = await permitService.issuePermit(req.params.id, req.user.id);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function suspendPermit(req, res, next) {
  try {
    const permit = await permitService.suspendPermit(req.params.id, req.user.id, req.body.reason);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function reinstatePermit(req, res, next) {
  try {
    const permit = await permitService.reinstatePermit(req.params.id, req.user.id, req.body.notes);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function revokePermit(req, res, next) {
  try {
    const permit = await permitService.revokePermit(req.params.id, req.user.id, req.body.reason);
    return res.status(200).json({ status: 'success', data: { permit } });
  } catch (err) {
    return next(err);
  }
}

async function getHistory(req, res, next) {
  try {
    const history = await permitService.getPermitHistory(req.params.id);
    return res.status(200).json({ status: 'success', data: { history } });
  } catch (err) {
    return next(err);
  }
}

async function uploadDocument(req, res, next) {
  try {
    const doc = await permitService.uploadDocument(req.params.id, req.user.id, req.body);
    return res.status(201).json({ status: 'success', data: { document: doc } });
  } catch (err) {
    return next(err);
  }
}

async function getDocuments(req, res, next) {
  try {
    const documents = await permitService.getPermitDocuments(req.params.id);
    return res.status(200).json({ status: 'success', data: { documents } });
  } catch (err) {
    return next(err);
  }
}

async function getFee(req, res, next) {
  try {
    const { PermitFee, FeePayment } = require('../models');
    const fee = await PermitFee.findOne({
      where: { permit_id: req.params.id },
      include: [{ model: FeePayment, as: 'payments', order: [['created_at', 'ASC']] }],
    });
    if (!fee) {
      return res.status(404).json({ status: 'error', message: 'Fee record not found.' });
    }
    return res.status(200).json({ status: 'success', data: { fee } });
  } catch (err) {
    return next(err);
  }
}

async function payFee(req, res, next) {
  try {
    const result = await feeService.recordFeePayment(req.params.id, req.body, req.user.id);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function claimExemption(req, res, next) {
  try {
    const { PermitFee } = require('../models');
    const fee = await PermitFee.findOne({ where: { permit_id: req.params.id } });
    if (!fee) {
      return res.status(404).json({ status: 'error', message: 'Fee record not found.' });
    }
    await fee.update({
      exemption_status: 'PENDING',
      exemption_category: req.body.exemption_category,
    });
    return res.status(200).json({ status: 'success', data: { fee } });
  } catch (err) {
    return next(err);
  }
}

async function approveExemption(req, res, next) {
  try {
    const { PermitFee } = require('../models');
    const fee = await PermitFee.findOne({ where: { permit_id: req.params.id } });
    if (!fee) {
      return res.status(404).json({ status: 'error', message: 'Fee record not found.' });
    }
    if (req.body.approved) {
      const updated = await feeService.applyExemption(fee.id, req.body.exemption_rate, req.user.id);
      return res.status(200).json({ status: 'success', data: { fee: updated } });
    } else {
      await fee.update({ exemption_status: 'REJECTED' });
      return res.status(200).json({ status: 'success', data: { fee } });
    }
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  submitApplication,
  listPermits,
  listMyPermits,
  getPermit,
  advanceStage,
  rejectStage,
  issuePermit,
  suspendPermit,
  reinstatePermit,
  revokePermit,
  getHistory,
  uploadDocument,
  getDocuments,
  getFee,
  payFee,
  claimExemption,
  approveExemption,
};

// @staged 2025-07-03
