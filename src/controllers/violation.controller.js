'use strict';

const violationService = require('../services/violation.service');

async function raiseViolation(req, res, next) {
  try {
    const violation = await violationService.raiseViolation(req.user.id, req.body);
    return res.status(201).json({ status: 'success', data: { violation } });
  } catch (err) {
    return next(err);
  }
}

async function listViolations(req, res, next) {
  try {
    const result = await violationService.listViolations(req.query);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function getViolation(req, res, next) {
  try {
    const violation = await violationService.getViolationById(req.params.id);
    return res.status(200).json({ status: 'success', data: { violation } });
  } catch (err) {
    return next(err);
  }
}

async function resolveViolation(req, res, next) {
  try {
    const violation = await violationService.resolveViolation(req.params.id, req.user.id);
    return res.status(200).json({ status: 'success', data: { violation } });
  } catch (err) {
    return next(err);
  }
}

async function dismissViolation(req, res, next) {
  try {
    const violation = await violationService.dismissViolation(
      req.params.id,
      req.user.id,
      req.body.justification
    );
    return res.status(200).json({ status: 'success', data: { violation } });
  } catch (err) {
    return next(err);
  }
}

module.exports = { raiseViolation, listViolations, getViolation, resolveViolation, dismissViolation };

// @staged 2025-11-05
