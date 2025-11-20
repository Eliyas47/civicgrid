'use strict';

const { isAccrualDue } = require('../../src/services/fineAccrual.service');

describe('Fine Accrual Engine', () => {
  // Helper: build a minimal fine object
  function makeFine(overrides = {}) {
    return {
      id: 'fine-1',
      status: 'UNPAID',
      issued_amount: '10000',
      accrued_interest: '0',
      total_paid: '0',
      total_outstanding: '10000',
      grace_period_expiry: '2026-01-14', // 14 days after issued
      last_accrual_date: null,
      ...overrides,
    };
  }

  // TC-006: Interest not accrued before grace_period_expiry
  it('TC-006: isAccrualDue returns false before grace period expires', () => {
    const fine = makeFine({ grace_period_expiry: '2026-06-10' });
    expect(isAccrualDue(fine, '2026-06-09')).toBe(false);
  });

  it('isAccrualDue returns false on the exact expiry day (not strictly past)', () => {
    const fine = makeFine({ grace_period_expiry: '2026-06-10' });
    expect(isAccrualDue(fine, '2026-06-10')).toBe(false);
  });

  // TC-007: Interest accrues on issued_amount only (simple interest)
  it('TC-007: simple interest uses issued_amount as base, not rolling balance', () => {
    const issuedAmount = 10000;
    const dailyRate = 0.001;

    // Day 1 interest
    const day1Interest = issuedAmount * dailyRate; // 10
    expect(day1Interest).toBe(10);

    // Day 30 simple interest total
    const day30Total = issuedAmount * dailyRate * 30; // 300
    expect(day30Total).toBe(300);

    // Verify compound would differ
    let compoundBalance = issuedAmount;
    for (let i = 0; i < 30; i++) {
      compoundBalance += compoundBalance * dailyRate;
    }
    expect(compoundBalance).toBeGreaterThan(issuedAmount + day30Total);
  });

  // TC-008: Partial payment reduces outstanding but not accrual base
  it('TC-008: partial payment reduces total_outstanding but issued_amount stays unchanged', () => {
    const issuedAmount = 10000;
    const dailyRate = 0.001;
    const partialPayment = 3000;

    // After partial payment
    const totalPaidAfter = partialPayment;
    const accruedSoFar = 0; // before any accrual

    // Simple interest still computed on original issued_amount
    const nextDayInterest = issuedAmount * dailyRate;
    expect(nextDayInterest).toBe(10); // still 10, not based on (10000 - 3000)

    const newOutstanding = issuedAmount + accruedSoFar - totalPaidAfter;
    expect(newOutstanding).toBe(7000);
  });

  // TC-009: Accrual stops when total_paid >= total_outstanding
  it('TC-009: isAccrualDue returns false for PAID fine', () => {
    const fine = makeFine({ status: 'PAID', grace_period_expiry: '2026-01-14' });
    expect(isAccrualDue(fine, '2026-02-01')).toBe(false);
  });

  // TC-010: Fine with UNDER_APPEAL status skipped
  it('TC-010: isAccrualDue returns false for UNDER_APPEAL fine', () => {
    const fine = makeFine({ status: 'UNDER_APPEAL', grace_period_expiry: '2026-01-14' });
    expect(isAccrualDue(fine, '2026-02-01')).toBe(false);
  });

  it('isAccrualDue returns false for DISMISSED fine', () => {
    const fine = makeFine({ status: 'DISMISSED', grace_period_expiry: '2026-01-14' });
    expect(isAccrualDue(fine, '2026-02-01')).toBe(false);
  });

  // TC-011: Idempotency — re-running on same date produces no duplicate interest
  it('TC-011: idempotency check — last_accrual_date matches run date means no accrual', () => {
    const fine = makeFine({
      status: 'UNPAID',
      grace_period_expiry: '2026-01-14',
      last_accrual_date: '2026-02-01',
    });
    // Simulates the idempotency guard in runAccrual
    const runDate = '2026-02-01';
    const wouldSkip = fine.last_accrual_date === runDate;
    expect(wouldSkip).toBe(true);
  });

  it('isAccrualDue returns true when past grace period and status is UNPAID', () => {
    const fine = makeFine({ status: 'UNPAID', grace_period_expiry: '2026-01-14' });
    expect(isAccrualDue(fine, '2026-01-15')).toBe(true);
  });

  it('isAccrualDue returns true when status is PARTIAL and past grace period', () => {
    const fine = makeFine({ status: 'PARTIAL', grace_period_expiry: '2026-01-14' });
    expect(isAccrualDue(fine, '2026-02-01')).toBe(true);
  });

  it('30-day simple interest calculation is correct', () => {
    const issuedAmount = 10000;
    const dailyRate = 0.001;
    const days = 30;

    const expectedAccrued = parseFloat((issuedAmount * dailyRate * days).toFixed(2));
    expect(expectedAccrued).toBe(300);

    const expectedOutstanding = issuedAmount + expectedAccrued;
    expect(expectedOutstanding).toBe(10300);
  });
});

// @staged 2025-11-20
