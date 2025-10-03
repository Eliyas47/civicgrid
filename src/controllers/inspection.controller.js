'use strict';

const inspectionService = require('../services/inspection.service');

async function getInspections(req, res, next) {
  try {
    const inspections = await inspectionService.getInspections(req.params.id);
    return res.status(200).json({ status: 'success', data: { inspections } });
  } catch (err) {
    return next(err);
  }
}

async function scheduleInspection(req, res, next) {
  try {
    const inspection = await inspectionService.scheduleInspection(
      req.params.id,
      parseInt(req.params.seq, 10),
      req.body.scheduled_date
    );
    return res.status(200).json({ status: 'success', data: { inspection } });
  } catch (err) {
    return next(err);
  }
}

async function recordOutcome(req, res, next) {
  try {
    const inspection = await inspectionService.recordOutcome(
      req.params.id,
      parseInt(req.params.seq, 10),
      req.user.id,
      req.body
    );
    return res.status(200).json({ status: 'success', data: { inspection } });
  } catch (err) {
    return next(err);
  }
}

async function skipInspection(req, res, next) {
  try {
    const inspection = await inspectionService.skipInspection(
      req.params.id,
      parseInt(req.params.seq, 10),
      req.user.id,
      req.body.justification
    );
    return res.status(200).json({ status: 'success', data: { inspection } });
  } catch (err) {
    return next(err);
  }
}

async function getRemediation(req, res, next) {
  try {
    const remediation = await inspectionService.getRemediation(req.params.id);
    return res.status(200).json({ status: 'success', data: { remediation } });
  } catch (err) {
    return next(err);
  }
}

async function submitRemediation(req, res, next) {
  try {
    const remediation = await inspectionService.submitRemediation(
      req.params.id,
      req.body.completion_report,
      req.user.id
    );
    return res.status(200).json({ status: 'success', data: { remediation } });
  } catch (err) {
    return next(err);
  }
}

async function closeRemediation(req, res, next) {
  try {
    const remediation = await inspectionService.closeRemediation(
      req.params.id,
      req.user.id,
      req.body.notes
    );
    return res.status(200).json({ status: 'success', data: { remediation } });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getInspections,
  scheduleInspection,
  recordOutcome,
  skipInspection,
  getRemediation,
  submitRemediation,
  closeRemediation,
};

// @staged 2025-10-03
