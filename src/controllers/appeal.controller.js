'use strict';

const appealService = require('../services/appeal.service');

async function fileAppeal(req, res, next) {
  try {
    const appeal = await appealService.fileAppeal(req.user.id, req.body);
    return res.status(201).json({ status: 'success', data: { appeal } });
  } catch (err) {
    return next(err);
  }
}

async function listAppeals(req, res, next) {
  try {
    const result = await appealService.listAppeals(req.query);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function getAppeal(req, res, next) {
  try {
    const appeal = await appealService.getAppealById(req.params.id);
    return res.status(200).json({ status: 'success', data: { appeal } });
  } catch (err) {
    return next(err);
  }
}

async function decide(req, res, next) {
  try {
    const appeal = await appealService.adjudicate(req.params.id, req.user.id, req.body);
    return res.status(200).json({ status: 'success', data: { appeal } });
  } catch (err) {
    return next(err);
  }
}

async function withdraw(req, res, next) {
  try {
    const appeal = await appealService.withdrawAppeal(req.params.id, req.user.id);
    return res.status(200).json({ status: 'success', data: { appeal } });
  } catch (err) {
    return next(err);
  }
}

module.exports = { fileAppeal, listAppeals, getAppeal, decide, withdraw };

// @staged 2025-11-14
