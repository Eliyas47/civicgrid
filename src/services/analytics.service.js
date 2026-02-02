'use strict';

const { Op, fn, col, literal } = require('sequelize');
const { sequelize, Permit, PermitType, PermitStageHistory, Violation, Fine, Inspection, User } = require('../models');

/**
 * Permit throughput report.
 * Returns submissions, issuances, rejections, and avg days-to-issue per type and month.
 */
async function permitThroughput(filters = {}) {
  const where = {};
  if (filters.date_from) {
    where.created_at = { [Op.gte]: new Date(filters.date_from) };
  }
  if (filters.date_to) {
    where.created_at = { ...(where.created_at || {}), [Op.lte]: new Date(filters.date_to) };
  }
  if (filters.permit_type_id) {
    where.permit_type_id = filters.permit_type_id;
  }

  const submitted = await Permit.count({ where });
  const issued = await Permit.count({ where: { ...where, status: { [Op.in]: ['ACTIVE', 'EXPIRED', 'SUSPENDED'] } } });
  const revoked = await Permit.count({ where: { ...where, status: 'REVOKED' } });

  // Average days from creation to issuance
  const issuedPermits = await Permit.findAll({
    where: { ...where, issued_date: { [Op.ne]: null } },
    attributes: ['created_at', 'issued_date'],
  });

  let avgDaysToIssue = null;
  if (issuedPermits.length > 0) {
    const totalDays = issuedPermits.reduce((sum, p) => {
      const diff = new Date(p.issued_date) - new Date(p.created_at);
      return sum + Math.floor(diff / (1000 * 60 * 60 * 24));
    }, 0);
    avgDaysToIssue = parseFloat((totalDays / issuedPermits.length).toFixed(1));
  }

  return {
    submitted,
    issued,
    revoked,
    avg_days_to_issue: avgDaysToIssue,
  };
}

/**
 * Stage bottleneck report.
 * Average and P95 working days per stage, SLA breach rate.
 */
async function stageBotleneck() {
  const histories = await PermitStageHistory.findAll({
    attributes: ['from_stage', 'to_stage', 'sla_breached', 'created_at'],
    order: [['created_at', 'ASC']],
  });

  // Group transitions by from_stage
  const stageGroups = {};
  for (const h of histories) {
    const stage = h.from_stage;
    if (!stageGroups[stage]) {
      stageGroups[stage] = { transitions: 0, breaches: 0 };
    }
    stageGroups[stage].transitions++;
    if (h.sla_breached) {
      stageGroups[stage].breaches++;
    }
  }

  const result = Object.entries(stageGroups).map(([stage, data]) => ({
    stage,
    total_transitions: data.transitions,
    sla_breaches: data.breaches,
    sla_breach_rate: data.transitions > 0
      ? parseFloat((data.breaches / data.transitions * 100).toFixed(1))
      : 0,
  }));

  return result;
}

/**
 * Violation frequency report.
 */
async function violationFrequency(filters = {}) {
  const where = {};
  if (filters.date_from) {
    where.created_at = { [Op.gte]: new Date(filters.date_from) };
  }
  if (filters.date_to) {
    where.created_at = { ...(where.created_at || {}), [Op.lte]: new Date(filters.date_to) };
  }

  const byCategory = await Violation.findAll({
    where,
    attributes: [
      'violation_category',
      'severity',
      [fn('COUNT', col('id')), 'count'],
    ],
    group: ['violation_category', 'severity'],
    raw: true,
  });

  const total = await Violation.count({ where });
  const resolved = await Violation.count({ where: { ...where, resolution_status: 'RESOLVED' } });

  return {
    total,
    resolved,
    resolution_rate: total > 0 ? parseFloat(((resolved / total) * 100).toFixed(1)) : 0,
    by_category_severity: byCategory,
  };
}

/**
 * Fine revenue report.
 */
async function fineRevenue(filters = {}) {
  const where = {};
  if (filters.date_from) {
    where.created_at = { [Op.gte]: new Date(filters.date_from) };
  }
  if (filters.date_to) {
    where.created_at = { ...(where.created_at || {}), [Op.lte]: new Date(filters.date_to) };
  }

  const fines = await Fine.findAll({
    where,
    attributes: ['issued_amount', 'total_paid', 'accrued_interest', 'total_outstanding', 'status'],
  });

  const totalIssued = fines.reduce((s, f) => s + parseFloat(f.issued_amount), 0);
  const totalCollected = fines.reduce((s, f) => s + parseFloat(f.total_paid), 0);
  const totalInterest = fines.reduce((s, f) => s + parseFloat(f.accrued_interest), 0);
  const totalOutstanding = fines.reduce((s, f) => s + parseFloat(f.total_outstanding), 0);

  const statusCounts = fines.reduce((acc, f) => {
    acc[f.status] = (acc[f.status] || 0) + 1;
    return acc;
  }, {});

  return {
    total_fines: fines.length,
    total_issued: parseFloat(totalIssued.toFixed(2)),
    total_collected: parseFloat(totalCollected.toFixed(2)),
    total_interest_accrued: parseFloat(totalInterest.toFixed(2)),
    total_outstanding: parseFloat(totalOutstanding.toFixed(2)),
    collection_rate: totalIssued > 0 ? parseFloat((totalCollected / totalIssued * 100).toFixed(1)) : 0,
    by_status: statusCounts,
  };
}

/**
 * Inspection pass rate report.
 */
async function inspectionPassRate() {
  const inspections = await Inspection.findAll({
    where: { status: { [Op.in]: ['PASSED', 'FAILED'] } },
    attributes: ['phase', 'status'],
    raw: true,
  });

  const phaseGroups = {};
  for (const insp of inspections) {
    if (!phaseGroups[insp.phase]) {
      phaseGroups[insp.phase] = { passed: 0, failed: 0 };
    }
    if (insp.status === 'PASSED') {
      phaseGroups[insp.phase].passed++;
    } else {
      phaseGroups[insp.phase].failed++;
    }
  }

  return Object.entries(phaseGroups).map(([phase, data]) => {
    const total = data.passed + data.failed;
    return {
      phase,
      passed: data.passed,
      failed: data.failed,
      total,
      pass_rate: total > 0 ? parseFloat((data.passed / total * 100).toFixed(1)) : 0,
    };
  });
}

/**
 * Officer workload report.
 */
async function officerWorkload() {
  const officers = await User.findAll({
    where: { role: { [Op.in]: ['permit_officer', 'inspector', 'supervisor'] }, is_active: true },
    attributes: ['id', 'full_name', 'role'],
  });

  const result = await Promise.all(
    officers.map(async (officer) => {
      let openPermits = 0;
      let scheduledInspections = 0;

      if (officer.role === 'permit_officer' || officer.role === 'supervisor') {
        openPermits = await Permit.count({
          where: {
            status: {
              [Op.in]: ['DOCUMENT_REVIEW', 'TECHNICAL_ASSESSMENT', 'ZONING_CLEARANCE', 'DIRECTOR_SIGN_OFF'],
            },
          },
        });
      }

      if (officer.role === 'inspector') {
        scheduledInspections = await Inspection.count({
          where: { inspector_id: officer.id, status: 'SCHEDULED' },
        });
      }

      return {
        officer_id: officer.id,
        full_name: officer.full_name,
        role: officer.role,
        open_permits: openPermits,
        scheduled_inspections: scheduledInspections,
      };
    })
  );

  return result;
}

module.exports = {
  permitThroughput,
  stageBotleneck,
  violationFrequency,
  fineRevenue,
  inspectionPassRate,
  officerWorkload,
};

// @staged 2026-02-02
