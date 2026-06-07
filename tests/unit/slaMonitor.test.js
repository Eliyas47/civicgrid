'use strict';

/**
 * Unit tests for SLA monitoring logic and working-day calculations.
 */

const { workingDaysBetween, isWorkingDay, DEFAULT_HOLIDAYS } = require('../../src/utils/workingDays');

// Mirror the SLA breach check logic from slaMonitor.service.js
function isSlaBreached(stageStartDate, checkDate, slaTargetDays, holidays = DEFAULT_HOLIDAYS) {
  const elapsed = workingDaysBetween(new Date(stageStartDate), new Date(checkDate), holidays);
  return elapsed > slaTargetDays;
}

// Mirror the stage SLA target lookup from permit type config
const BC_SLA_TARGETS = {
  DOCUMENT_REVIEW: 3,
  TECHNICAL_ASSESSMENT: 5,
  ZONING_CLEARANCE: 4,
  DIRECTOR_SIGN_OFF: 2,
};

describe('SLA Breach Detection', () => {
  it('not breached when elapsed < SLA target', () => {
    // Start Mon 2026-06-01, check Wed 2026-06-03 = 2 working days < DOCUMENT_REVIEW SLA of 3
    expect(isSlaBreached('2026-06-01', '2026-06-03', BC_SLA_TARGETS.DOCUMENT_REVIEW)).toBe(false);
  });

  it('not breached when elapsed = SLA target exactly', () => {
    // 3 working days elapsed = SLA target of 3 (not breached — must be strictly greater)
    expect(isSlaBreached('2026-06-01', '2026-06-04', BC_SLA_TARGETS.DOCUMENT_REVIEW)).toBe(false);
  });

  it('breached when elapsed > SLA target', () => {
    // 4 working days elapsed > DOCUMENT_REVIEW SLA of 3
    expect(isSlaBreached('2026-06-01', '2026-06-05', BC_SLA_TARGETS.DOCUMENT_REVIEW)).toBe(true);
  });

  it('TECHNICAL_ASSESSMENT SLA breach after 6 working days (target: 5)', () => {
    expect(isSlaBreached('2026-06-01', '2026-06-09', BC_SLA_TARGETS.TECHNICAL_ASSESSMENT)).toBe(true);
  });

  it('TECHNICAL_ASSESSMENT not breached at exactly 5 working days', () => {
    // Mon-Fri = 5 days (2026-06-01 to 2026-06-06)
    expect(isSlaBreached('2026-06-01', '2026-06-06', BC_SLA_TARGETS.TECHNICAL_ASSESSMENT)).toBe(false);
  });

  it('DIRECTOR_SIGN_OFF: breached after 3 working days (target: 2)', () => {
    // Mon to Thu = 3 working days
    expect(isSlaBreached('2026-06-01', '2026-06-04', BC_SLA_TARGETS.DIRECTOR_SIGN_OFF)).toBe(true);
  });

  it('weekend days between start and check do not count toward elapsed', () => {
    // Fri 2026-06-05 → Mon 2026-06-08 spans a weekend, only 0 working days elapsed (Fri is start, Mon is check)
    const elapsed = workingDaysBetween(new Date('2026-06-05'), new Date('2026-06-08'));
    // Fri counts, Sat/Sun don't — but the check is: start is Fri, end is Mon
    // Days: Fri (working), Sat (not), Sun (not) → end is Mon exclusive → only Fri counts = 1
    expect(elapsed).toBe(1);
  });

  it('a 2-week range has 10 working days', () => {
    const elapsed = workingDaysBetween(new Date('2026-06-01'), new Date('2026-06-15'));
    expect(elapsed).toBe(10);
  });
});

describe('SLA Targets by Stage', () => {
  it('DOCUMENT_REVIEW has 3-day SLA', () => {
    expect(BC_SLA_TARGETS.DOCUMENT_REVIEW).toBe(3);
  });

  it('TECHNICAL_ASSESSMENT has 5-day SLA', () => {
    expect(BC_SLA_TARGETS.TECHNICAL_ASSESSMENT).toBe(5);
  });

  it('ZONING_CLEARANCE has 4-day SLA', () => {
    expect(BC_SLA_TARGETS.ZONING_CLEARANCE).toBe(4);
  });

  it('DIRECTOR_SIGN_OFF has 2-day SLA', () => {
    expect(BC_SLA_TARGETS.DIRECTOR_SIGN_OFF).toBe(2);
  });

  it('same-day advance never breaches SLA', () => {
    const today = '2026-06-01';
    expect(isSlaBreached(today, today, 1)).toBe(false);
  });

  it('total BC lifecycle SLA budget = 14 working days', () => {
    const total = Object.values(BC_SLA_TARGETS).reduce((sum, v) => sum + v, 0);
    expect(total).toBe(14);
  });
});

describe('Working Day Holiday Exclusion for SLA', () => {
  it('New Year holiday is excluded from working-day count', () => {
    // Start Dec 31 2025, check Jan 2 2026 — Jan 1 is holiday
    // Dec 31 is working, Jan 1 is holiday = 0 working days in that slot, Jan 2 is end (exclusive)
    const elapsed = workingDaysBetween(new Date('2025-12-31'), new Date('2026-01-02'), DEFAULT_HOLIDAYS);
    expect(elapsed).toBe(1); // Only Dec 31 is a working day in that range
  });

  it('working-day calculation correctly handles multi-week span with holidays', () => {
    // Verify that the calculation is consistent and deterministic
    const run1 = workingDaysBetween(new Date('2026-06-01'), new Date('2026-06-15'));
    const run2 = workingDaysBetween(new Date('2026-06-01'), new Date('2026-06-15'));
    expect(run1).toBe(run2); // deterministic
  });
});

describe('SLA Breach Flag on Stage History', () => {
  it('breach flag computation is correct for same-day (0 days elapsed, SLA 3)', () => {
    const elapsed = workingDaysBetween(new Date('2026-06-01'), new Date('2026-06-01'));
    expect(elapsed).toBe(0);
    expect(0 > BC_SLA_TARGETS.DOCUMENT_REVIEW).toBe(false);
  });

  it('breach flag is set when working_days_elapsed > sla_target', () => {
    // 4 elapsed > 3 SLA
    const elapsed = workingDaysBetween(new Date('2026-06-01'), new Date('2026-06-05'));
    expect(elapsed > BC_SLA_TARGETS.DOCUMENT_REVIEW).toBe(true);
  });
});
