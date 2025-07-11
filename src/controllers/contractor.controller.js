'use strict';

const contractorService = require('../services/contractor.service');

async function registerContractor(req, res, next) {
  try {
    const contractor = await contractorService.registerContractor(req.body);
    return res.status(201).json({ status: 'success', data: { contractor } });
  } catch (err) {
    return next(err);
  }
}

async function listContractors(req, res, next) {
  try {
    const result = await contractorService.listContractors(req.query);
    return res.status(200).json({ status: 'success', data: result });
  } catch (err) {
    return next(err);
  }
}

async function getContractor(req, res, next) {
  try {
    const contractor = await contractorService.getContractorById(req.params.id);
    return res.status(200).json({ status: 'success', data: { contractor } });
  } catch (err) {
    return next(err);
  }
}

async function updateContractor(req, res, next) {
  try {
    const contractor = await contractorService.updateContractor(req.params.id, req.body);
    return res.status(200).json({ status: 'success', data: { contractor } });
  } catch (err) {
    return next(err);
  }
}

module.exports = { registerContractor, listContractors, getContractor, updateContractor };

// @staged 2025-07-11
