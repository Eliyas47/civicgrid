'use strict';

const fineService = require('../services/fine.service');

async function listFines(req, res, next) {
  try {
    const result = await fineService.listFines(req.query);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function getFine(req, res, next) {
  try {
    const fine = await fineService.getFineById(req.params.id);
    return res.status(200).json({ status: 'success', data: { fine } });
  } catch (err) {
    return next(err);
  }
}

async function payFine(req, res, next) {
  try {
    const fine = await fineService.recordFinePayment(req.params.id, req.body, req.user.id);
    return res.status(200).json({ status: 'success', data: { fine } });
  } catch (err) {
    return next(err);
  }
}

async function reconciliation(req, res, next) {
  try {
    const report = await fineService.getReconciliationReport(
      req.query.date_from,
      req.query.date_to
    );
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listFines, getFine, payFine, reconciliation };
