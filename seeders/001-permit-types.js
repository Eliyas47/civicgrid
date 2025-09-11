'use strict';

const { v4: uuidv4 } = require('uuid');

const BC_ID = uuidv4();
const DEM_ID = uuidv4();
const SIGN_ID = uuidv4();
const COU_ID = uuidv4();

module.exports = {
  async up(queryInterface) {
    await queryInterface.bulkInsert('permit_types', [
      {
        id: BC_ID,
        type_code: 'BC',
        name: 'Building Construction',
        validity_days: 730,
        appeal_window_days: 21,
        fine_category_multiplier: 1.5,
        daily_interest_rate: 0.001,
        stage_sequence: JSON.stringify([
          'DOCUMENT_REVIEW',
          'TECHNICAL_ASSESSMENT',
          'ZONING_CLEARANCE',
          'DIRECTOR_SIGN_OFF',
        ]),
        inspection_chain: JSON.stringify([
          { sequence: 1, phase: 'FOUNDATION' },
          { sequence: 2, phase: 'FRAMING' },
          { sequence: 3, phase: 'PLUMBING' },
          { sequence: 4, phase: 'ELECTRICAL' },
          { sequence: 5, phase: 'FINAL' },
        ]),
        sla_targets: JSON.stringify({
          DOCUMENT_REVIEW: 3,
          TECHNICAL_ASSESSMENT: 5,
          ZONING_CLEARANCE: 4,
          DIRECTOR_SIGN_OFF: 2,
        }),
        document_checklist: JSON.stringify({
          DOCUMENT_REVIEW: ['site_plan', 'ownership_proof', 'structural_drawings'],
        }),
        surcharge_rules: JSON.stringify([
          { condition: 'is_heritage_zone = true', type: 'additive', amount: 10000 },
          { condition: 'storeys > 4', type: 'multiplicative', factor: 1.25 },
        ]),
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: DEM_ID,
        type_code: 'DEM',
        name: 'Demolition',
        validity_days: 180,
        appeal_window_days: 14,
        fine_category_multiplier: 2.0,
        daily_interest_rate: 0.001,
        stage_sequence: JSON.stringify([
          'DOCUMENT_REVIEW',
          'TECHNICAL_ASSESSMENT',
          'DIRECTOR_SIGN_OFF',
        ]),
        inspection_chain: JSON.stringify([
          { sequence: 1, phase: 'PRE_DEMOLITION' },
          { sequence: 2, phase: 'FINAL_CLEARANCE' },
        ]),
        sla_targets: JSON.stringify({
          DOCUMENT_REVIEW: 3,
          TECHNICAL_ASSESSMENT: 5,
          DIRECTOR_SIGN_OFF: 2,
        }),
        document_checklist: JSON.stringify({
          DOCUMENT_REVIEW: ['site_plan', 'ownership_proof'],
        }),
        surcharge_rules: JSON.stringify([
          { condition: 'is_heritage_zone = true', type: 'multiplicative', factor: 2.0 },
        ]),
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: SIGN_ID,
        type_code: 'SIGN',
        name: 'Signage Erection',
        validity_days: 365,
        appeal_window_days: 14,
        fine_category_multiplier: 1.0,
        daily_interest_rate: 0.001,
        stage_sequence: JSON.stringify(['DOCUMENT_REVIEW', 'TECHNICAL_ASSESSMENT']),
        inspection_chain: JSON.stringify([{ sequence: 1, phase: 'INSTALLATION_FINAL' }]),
        sla_targets: JSON.stringify({ DOCUMENT_REVIEW: 3, TECHNICAL_ASSESSMENT: 3 }),
        document_checklist: JSON.stringify({ DOCUMENT_REVIEW: ['site_plan', 'signage_design'] }),
        surcharge_rules: JSON.stringify([]),
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: COU_ID,
        type_code: 'COU',
        name: 'Change of Use',
        validity_days: 365,
        appeal_window_days: 21,
        fine_category_multiplier: 1.2,
        daily_interest_rate: 0.001,
        stage_sequence: JSON.stringify([
          'DOCUMENT_REVIEW',
          'ZONING_CLEARANCE',
          'DIRECTOR_SIGN_OFF',
        ]),
        inspection_chain: JSON.stringify([{ sequence: 1, phase: 'COMPLIANCE_VERIFICATION' }]),
        sla_targets: JSON.stringify({
          DOCUMENT_REVIEW: 3,
          ZONING_CLEARANCE: 4,
          DIRECTOR_SIGN_OFF: 2,
        }),
        document_checklist: JSON.stringify({
          DOCUMENT_REVIEW: ['ownership_proof', 'current_use_certificate'],
        }),
        surcharge_rules: JSON.stringify([]),
        is_active: true,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);

    // Seed fee schedules for BC
    await queryInterface.bulkInsert('fee_schedules', [
      {
        id: uuidv4(),
        permit_type_id: BC_ID,
        lower_bound: 0,
        upper_bound: 500000,
        base_amount: 2000,
        rate_per_unit: 0.004,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        permit_type_id: BC_ID,
        lower_bound: 500000,
        upper_bound: 2000000,
        base_amount: 4000,
        rate_per_unit: 0.003,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        permit_type_id: BC_ID,
        lower_bound: 2000000,
        upper_bound: 10000000,
        base_amount: 8500,
        rate_per_unit: 0.002,
        created_at: new Date(),
        updated_at: new Date(),
      },
      {
        id: uuidv4(),
        permit_type_id: BC_ID,
        lower_bound: 10000000,
        upper_bound: null,
        base_amount: 24500,
        rate_per_unit: 0.001,
        created_at: new Date(),
        updated_at: new Date(),
      },
      // DEM fee schedules
      {
        id: uuidv4(),
        permit_type_id: DEM_ID,
        lower_bound: 0,
        upper_bound: null,
        base_amount: 5000,
        rate_per_unit: 0.005,
        created_at: new Date(),
        updated_at: new Date(),
      },
      // SIGN fee schedules
      {
        id: uuidv4(),
        permit_type_id: SIGN_ID,
        lower_bound: 0,
        upper_bound: null,
        base_amount: 1000,
        rate_per_unit: 0.002,
        created_at: new Date(),
        updated_at: new Date(),
      },
      // COU fee schedules
      {
        id: uuidv4(),
        permit_type_id: COU_ID,
        lower_bound: 0,
        upper_bound: null,
        base_amount: 3000,
        rate_per_unit: 0.003,
        created_at: new Date(),
        updated_at: new Date(),
      },
    ]);
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('fee_schedules', null, {});
    await queryInterface.bulkDelete('permit_types', null, {});
  },
};

// @staged 2025-09-11
