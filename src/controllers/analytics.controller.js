'use strict';

const analyticsService = require('../services/analytics.service');
const notificationService = require('../services/notification.service');

async function permitThroughput(req, res, next) {
  try {
    const report = await analyticsService.permitThroughput(req.query);
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

async function stageBotleneck(req, res, next) {
  try {
    const report = await analyticsService.stageBotleneck();
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

async function violationFrequency(req, res, next) {
  try {
    const report = await analyticsService.violationFrequency(req.query);
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

async function fineRevenue(req, res, next) {
  try {
    const report = await analyticsService.fineRevenue(req.query);
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

async function inspectionPassRate(req, res, next) {
  try {
    const report = await analyticsService.inspectionPassRate();
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

async function officerWorkload(req, res, next) {
  try {
    const report = await analyticsService.officerWorkload();
    return res.status(200).json({ status: 'success', data: { report } });
  } catch (err) {
    return next(err);
  }
}

async function getPendingNotifications(req, res, next) {
  try {
    const notifications = await notificationService.getPendingNotifications(
      parseInt(req.query.limit, 10) || 100
    );
    return res.status(200).json({ status: 'success', data: { notifications } });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  permitThroughput,
  stageBotleneck,
  violationFrequency,
  fineRevenue,
  inspectionPassRate,
  officerWorkload,
  getPendingNotifications,
};

// @staged 2026-02-03
