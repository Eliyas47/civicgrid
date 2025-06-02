'use strict';

const router = require('express').Router();
const Joi = require('joi');
const { validate } = require('../middleware/validate.middleware');
const { authenticate } = require('../middleware/auth.middleware');
const ctrl = require('../controllers/auth.controller');

const registerSchema = {
  body: Joi.object({
    full_name: Joi.string().min(2).max(150).required(),
    email: Joi.string().email().required(),
    password: Joi.string().min(8).required(),
    role: Joi.string()
      .valid('applicant', 'contractor', 'inspector', 'permit_officer', 'supervisor', 'adjudicator', 'admin')
      .default('applicant'),
    phone_number: Joi.string().max(30).optional(),
  }),
};

const loginSchema = {
  body: Joi.object({
    email: Joi.string().email().required(),
    password: Joi.string().required(),
  }),
};

router.post('/register', validate(registerSchema), ctrl.register);
router.post('/login', validate(loginSchema), ctrl.login);
router.get('/me', authenticate, ctrl.getMe);

module.exports = router;
