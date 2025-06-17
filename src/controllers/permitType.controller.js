'use strict';

const { PermitType, FeeSchedule } = require('../models');
const { AppError } = require('../middleware/error.middleware');

async function listPermitTypes(req, res, next) {
  try {
    const types = await PermitType.findAll({
      where: { is_active: true },
      order: [['name', 'ASC']],
    });
    return res.status(200).json({ status: 'success', data: { permit_types: types } });
  } catch (err) {
    return next(err);
  }
}

async function createPermitType(req, res, next) {
  try {
    const permitType = await PermitType.create(req.body);
    return res.status(201).json({ status: 'success', data: { permit_type: permitType } });
  } catch (err) {
    return next(err);
  }
}

async function getPermitType(req, res, next) {
  try {
    const permitType = await PermitType.findByPk(req.params.id, {
      include: [{ model: FeeSchedule, as: 'fee_schedules', order: [['lower_bound', 'ASC']] }],
    });
    if (!permitType) {
      return next(new AppError('Permit type not found.', 404));
    }
    return res.status(200).json({ status: 'success', data: { permit_type: permitType } });
  } catch (err) {
    return next(err);
  }
}

async function updatePermitType(req, res, next) {
  try {
    const permitType = await PermitType.findByPk(req.params.id);
    if (!permitType) {
      return next(new AppError('Permit type not found.', 404));
    }
    await permitType.update(req.body);
    return res.status(200).json({ status: 'success', data: { permit_type: permitType } });
  } catch (err) {
    return next(err);
  }
}

module.exports = { listPermitTypes, createPermitType, getPermitType, updatePermitType };

// @staged 2025-06-17
