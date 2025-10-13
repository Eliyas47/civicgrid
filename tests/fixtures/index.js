'use strict';

const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');

// ---- Shared IDs ----
const IDS = {
  users: {
    admin: uuidv4(),
    applicant: uuidv4(),
    applicant2: uuidv4(),
    contractor_user: uuidv4(),
    inspector: uuidv4(),
    permit_officer: uuidv4(),
    supervisor: uuidv4(),
    adjudicator: uuidv4(),
  },
  contractors: {
    valid: uuidv4(),
    expired: uuidv4(),
    high_risk: uuidv4(),
  },
  permitTypes: {
    bc: uuidv4(),
    dem: uuidv4(),
  },
  feeSchedules: {
    bc_bracket1: uuidv4(),
    bc_bracket2: uuidv4(),
    bc_bracket3: uuidv4(),
    bc_bracket4: uuidv4(),
    dem_bracket1: uuidv4(),
  },
};

// ---- User fixtures ----
async function buildUsers() {
  const hash = await bcrypt.hash('Password123!', 10);

  return [
    { id: IDS.users.admin, full_name: 'Admin User', email: 'admin@civicgrid.test', password_hash: hash, role: 'admin', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.applicant, full_name: 'Abebe Girma', email: 'abebe@civicgrid.test', password_hash: hash, role: 'applicant', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.applicant2, full_name: 'Tigist Kebede', email: 'tigist@civicgrid.test', password_hash: hash, role: 'applicant', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.contractor_user, full_name: 'Contractor Rep', email: 'contractor@civicgrid.test', password_hash: hash, role: 'contractor', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.inspector, full_name: 'Dawit Tadesse', email: 'inspector@civicgrid.test', password_hash: hash, role: 'inspector', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.permit_officer, full_name: 'Hana Bekele', email: 'officer@civicgrid.test', password_hash: hash, role: 'permit_officer', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.supervisor, full_name: 'Samuel Alemu', email: 'supervisor@civicgrid.test', password_hash: hash, role: 'supervisor', is_active: true, created_at: new Date(), updated_at: new Date() },
    { id: IDS.users.adjudicator, full_name: 'Marta Haile', email: 'adjudicator@civicgrid.test', password_hash: hash, role: 'adjudicator', is_active: true, created_at: new Date(), updated_at: new Date() },
  ];
}

// ---- Contractor fixtures ----
function buildContractors() {
  const future = new Date();
  future.setFullYear(future.getFullYear() + 2);

  const past = new Date();
  past.setFullYear(past.getFullYear() - 1);

  return [
    {
      id: IDS.contractors.valid,
      company_name: 'Addis Build Co',
      registration_number: 'REG-001',
      licence_category: 'Grade A',
      licence_expiry: future.toISOString().split('T')[0],
      compliance_score: 90,
      risk_flag: 'NORMAL',
      created_at: new Date(),
      updated_at: new Date(),
    },
    {
      id: IDS.contractors.expired,
      company_name: 'Expired Contractor Ltd',
      registration_number: 'REG-002',
      licence_category: 'Grade B',
      licence_expiry: past.toISOString().split('T')[0],
      compliance_score: 80,
      risk_flag: 'NORMAL',
      created_at: new Date(),
      updated_at: new Date(),
    },
    {
      id: IDS.contractors.high_risk,
      company_name: 'High Risk Builders',
      registration_number: 'REG-003',
      licence_category: 'Grade C',
      licence_expiry: future.toISOString().split('T')[0],
      compliance_score: 30,
      risk_flag: 'HIGH_RISK',
      created_at: new Date(),
      updated_at: new Date(),
    },
  ];
}

// ---- Permit type fixtures ----
function buildPermitTypes() {
  return [
    {
      id: IDS.permitTypes.bc,
      type_code: 'BC',
      name: 'Building Construction',
      validity_days: 730,
      appeal_window_days: 21,
      fine_category_multiplier: 1.5,
      daily_interest_rate: 0.001,
      stage_sequence: JSON.stringify(['DOCUMENT_REVIEW', 'TECHNICAL_ASSESSMENT', 'ZONING_CLEARANCE', 'DIRECTOR_SIGN_OFF']),
      inspection_chain: JSON.stringify([
        { sequence: 1, phase: 'FOUNDATION' },
        { sequence: 2, phase: 'FRAMING' },
        { sequence: 3, phase: 'PLUMBING' },
        { sequence: 4, phase: 'ELECTRICAL' },
        { sequence: 5, phase: 'FINAL' },
      ]),
      sla_targets: JSON.stringify({ DOCUMENT_REVIEW: 3, TECHNICAL_ASSESSMENT: 5, ZONING_CLEARANCE: 4, DIRECTOR_SIGN_OFF: 2 }),
      document_checklist: JSON.stringify({}),
      surcharge_rules: JSON.stringify([]),
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    },
    {
      id: IDS.permitTypes.dem,
      type_code: 'DEM',
      name: 'Demolition',
      validity_days: 180,
      appeal_window_days: 14,
      fine_category_multiplier: 2.0,
      daily_interest_rate: 0.001,
      stage_sequence: JSON.stringify(['DOCUMENT_REVIEW', 'TECHNICAL_ASSESSMENT', 'DIRECTOR_SIGN_OFF']),
      inspection_chain: JSON.stringify([{ sequence: 1, phase: 'PRE_DEMOLITION' }, { sequence: 2, phase: 'FINAL_CLEARANCE' }]),
      sla_targets: JSON.stringify({ DOCUMENT_REVIEW: 3, TECHNICAL_ASSESSMENT: 5, DIRECTOR_SIGN_OFF: 2 }),
      document_checklist: JSON.stringify({}),
      surcharge_rules: JSON.stringify([]),
      is_active: true,
      created_at: new Date(),
      updated_at: new Date(),
    },
  ];
}

// ---- Fee schedule fixtures (BC brackets) ----
function buildFeeSchedules() {
  return [
    { id: IDS.feeSchedules.bc_bracket1, permit_type_id: IDS.permitTypes.bc, lower_bound: 0, upper_bound: 500000, base_amount: 2000, rate_per_unit: 0.004, created_at: new Date(), updated_at: new Date() },
    { id: IDS.feeSchedules.bc_bracket2, permit_type_id: IDS.permitTypes.bc, lower_bound: 500000, upper_bound: 2000000, base_amount: 4000, rate_per_unit: 0.003, created_at: new Date(), updated_at: new Date() },
    { id: IDS.feeSchedules.bc_bracket3, permit_type_id: IDS.permitTypes.bc, lower_bound: 2000000, upper_bound: 10000000, base_amount: 8500, rate_per_unit: 0.002, created_at: new Date(), updated_at: new Date() },
    { id: IDS.feeSchedules.bc_bracket4, permit_type_id: IDS.permitTypes.bc, lower_bound: 10000000, upper_bound: null, base_amount: 24500, rate_per_unit: 0.001, created_at: new Date(), updated_at: new Date() },
    { id: IDS.feeSchedules.dem_bracket1, permit_type_id: IDS.permitTypes.dem, lower_bound: 0, upper_bound: null, base_amount: 5000, rate_per_unit: 0.005, created_at: new Date(), updated_at: new Date() },
  ];
}

module.exports = { IDS, buildUsers, buildContractors, buildPermitTypes, buildFeeSchedules };

// @staged 2025-10-13
