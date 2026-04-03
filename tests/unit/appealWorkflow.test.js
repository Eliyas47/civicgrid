'use strict';

/**
 * Unit tests for appeal workflow logic (pure computation, no DB).
 */

/**
 * Checks whether an appeal is within the eligibility window.
 * The window is measured from fine.issued_date (created_at), NOT from now (filed_at).
 * This mirrors the correct logic in appeal.service.js.
 */
function isWithinAppealWindow(fineIssuedDate, filedAt, windowDays) {
  const issued = new Date(fineIssuedDate);
  const filed = new Date(filedAt);
  const windowDeadline = new Date(issued);
  windowDeadline.setDate(windowDeadline.getDate() + windowDays);
  return filed <= windowDeadline;
}

/**
 * Buggy version: uses filed_at instead of issued_date as the window start.
 * This is the ST-08 bug — for illustration/verification in tests.
 */
function isWithinAppealWindowBuggy(fineIssuedDate, filedAt, windowDays) {
  // BUG: uses filed_at as the start, so an appeal filed on day 1 of a fine
  // issued 25 days ago would incorrectly appear within the 21-day window.
  const filed = new Date(filedAt);
  const windowDeadline = new Date(filed);
  windowDeadline.setDate(windowDeadline.getDate() + windowDays);
  return filed <= windowDeadline;
}

/**
 * Calculates post-adjudication fine amount for REDUCED outcome.
 */
function applyReduction(issuedAmount, reductionPercentage, reductionAmount) {
  let newAmount = parseFloat(issuedAmount);
  if (reductionAmount) {
    newAmount = Math.max(0, newAmount - parseFloat(reductionAmount));
  } else if (reductionPercentage) {
    newAmount = parseFloat((newAmount * (1 - parseFloat(reductionPercentage) / 100)).toFixed(2));
  }
  return parseFloat(newAmount.toFixed(2));
}

describe('Appeal Eligibility Window', () => {
  const WINDOW_DAYS = 21;

  it('appeal filed on day 1 is within window', () => {
    const issued = '2026-06-01';
    const filed = '2026-06-02'; // 1 day later
    expect(isWithinAppealWindow(issued, filed, WINDOW_DAYS)).toBe(true);
  });

  it('appeal filed on day 21 (last day) is within window', () => {
    const issued = '2026-06-01';
    const filed = '2026-06-22'; // 21 days later
    expect(isWithinAppealWindow(issued, filed, WINDOW_DAYS)).toBe(true);
  });

  it('appeal filed on day 22 is outside window', () => {
    const issued = '2026-06-01';
    const filed = '2026-06-23'; // 22 days later
    expect(isWithinAppealWindow(issued, filed, WINDOW_DAYS)).toBe(false);
  });

  it('appeal filed 25 days after issuance is outside 21-day window', () => {
    const issued = '2026-05-01';
    const filed = '2026-05-26'; // 25 days later
    expect(isWithinAppealWindow(issued, filed, WINDOW_DAYS)).toBe(false);
  });

  it('ST-08 bug demonstration: buggy version incorrectly allows late appeals', () => {
    // Fine issued 25 days ago
    const issued = new Date();
    issued.setDate(issued.getDate() - 25);
    const issuedStr = issued.toISOString().split('T')[0];
    const filedStr = new Date().toISOString().split('T')[0]; // filed today

    // Correct: 25 days past 21-day window — should be rejected
    expect(isWithinAppealWindow(issuedStr, filedStr, WINDOW_DAYS)).toBe(false);

    // Buggy: uses filed_at as start, so filed today + 21 days in future = always passes
    expect(isWithinAppealWindowBuggy(issuedStr, filedStr, WINDOW_DAYS)).toBe(true);
  });

  it('handles 14-day window for permit decisions', () => {
    const issued = '2026-06-01';
    const filed = '2026-06-15'; // 14 days later
    expect(isWithinAppealWindow(issued, filed, 14)).toBe(true);
  });

  it('rejects appeal 15 days after rejection with 14-day window', () => {
    const issued = '2026-06-01';
    const filed = '2026-06-16'; // 15 days later
    expect(isWithinAppealWindow(issued, filed, 14)).toBe(false);
  });
});

describe('Adjudication Outcomes', () => {
  it('REDUCED by percentage: 50% reduction on 10000 = 5000', () => {
    expect(applyReduction(10000, 50, null)).toBe(5000);
  });

  it('REDUCED by fixed amount: subtract 3000 from 10000 = 7000', () => {
    expect(applyReduction(10000, null, 3000)).toBe(7000);
  });

  it('REDUCED by 100% results in 0', () => {
    expect(applyReduction(10000, 100, null)).toBe(0);
  });

  it('REDUCED by fixed amount exceeding principal clamps to 0', () => {
    expect(applyReduction(5000, null, 9999)).toBe(0);
  });

  it('REDUCED by 25% on 8000 = 6000', () => {
    expect(applyReduction(8000, 25, null)).toBe(6000);
  });

  it('UPHELD: original amount unchanged', () => {
    // UPHELD means no reduction applied
    const original = 15000;
    expect(applyReduction(original, null, null)).toBe(original);
  });

  it('rounding: 33.33% reduction on 10000 = 6667', () => {
    // 10000 * (1 - 0.3333) = 10000 * 0.6667 = 6667
    expect(applyReduction(10000, 33.33, null)).toBe(6667);
  });
});

describe('Fine Status After Appeal Resolution', () => {
  function getFineStatusAfterAdjudication(outcome, totalPaid, newIssuedAmount, accruedInterest) {
    if (outcome === 'DISMISSED') {
      return 'DISMISSED';
    }

    const paid = parseFloat(totalPaid);
    const issued = parseFloat(newIssuedAmount);
    const accrued = parseFloat(accruedInterest);
    const outstanding = Math.max(0, issued + accrued - paid);

    if (outstanding === 0) {
      return 'PAID';
    }
    return paid > 0 ? 'PARTIAL' : 'UNPAID';
  }

  it('DISMISSED outcome sets fine to DISMISSED', () => {
    expect(getFineStatusAfterAdjudication('DISMISSED', 0, 10000, 0)).toBe('DISMISSED');
  });

  it('UPHELD with no payments = UNPAID', () => {
    expect(getFineStatusAfterAdjudication('UPHELD', 0, 10000, 0)).toBe('UNPAID');
  });

  it('REDUCED where reduced amount = total paid = PAID', () => {
    expect(getFineStatusAfterAdjudication('REDUCED', 5000, 5000, 0)).toBe('PAID');
  });

  it('UPHELD with partial payment = PARTIAL', () => {
    expect(getFineStatusAfterAdjudication('UPHELD', 3000, 10000, 0)).toBe('PARTIAL');
  });

  it('REDUCED where remaining balance > 0 = UNPAID', () => {
    expect(getFineStatusAfterAdjudication('REDUCED', 0, 5000, 0)).toBe('UNPAID');
  });
});

// @staged 2026-04-03
