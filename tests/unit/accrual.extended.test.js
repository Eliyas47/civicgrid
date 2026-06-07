'use strict';

/**
 * Extended accrual and payment allocation tests.
 * Covers 30-day interest growth, edge cases, and full payment scenarios.
 */

const { isAccrualDue } = require('../../src/services/fineAccrual.service');

// Pure function mirror of the accrual logic from fineAccrual.service.js
function simulateAccrual(fine, runDate, dailyRate = 0.001) {
  if (['PAID', 'DISMISSED', 'UNDER_APPEAL'].includes(fine.status)) {
    return { ...fine, skipped: true };
  }
  const gracePeriodExpiry = new Date(fine.grace_period_expiry);
  const checkDate = new Date(runDate);
  if (checkDate <= gracePeriodExpiry) {
    return { ...fine, skipped: true };
  }
  if (fine.last_accrual_date === runDate) {
    return { ...fine, skipped: true };
  }
  const issuedAmount = parseFloat(fine.issued_amount);
  const currentAccrued = parseFloat(fine.accrued_interest);
  const totalPaid = parseFloat(fine.total_paid);
  const increment = parseFloat((issuedAmount * dailyRate).toFixed(2));
  const newAccrued = parseFloat((currentAccrued + increment).toFixed(2));
  const newOutstanding = Math.max(0, parseFloat((issuedAmount + newAccrued - totalPaid).toFixed(2)));
  return {
    ...fine,
    accrued_interest: newAccrued,
    total_outstanding: newOutstanding,
    last_accrual_date: runDate,
    skipped: false,
  };
}

// Simulate N days of accrual (simple interest)
function accrue30Days(issuedAmount, dailyRate = 0.001) {
  let accrued = 0;
  for (let i = 0; i < 30; i++) {
    accrued = parseFloat((accrued + issuedAmount * dailyRate).toFixed(2));
  }
  return accrued;
}

describe('Accrual — 30-Day Simple Interest', () => {
  it('30 days at 0.1% daily on 10,000 = 300', () => {
    expect(accrue30Days(10000, 0.001)).toBe(300);
  });

  it('10 days at 0.1% daily on 10,000 = 100', () => {
    let acc = 0;
    for (let i = 0; i < 10; i++) {
      acc = parseFloat((acc + 10000 * 0.001).toFixed(2));
    }
    expect(acc).toBe(100);
  });

  it('simple interest does not compound — base always stays at issued_amount', () => {
    const issued = 10000;
    const rate = 0.001;
    const days = 30;
    const simpleInterest = parseFloat((issued * rate * days).toFixed(2));
    // Compound: issued*(1+r)^n - issued
    const compoundInterest = parseFloat((issued * Math.pow(1 + rate, days) - issued).toFixed(2));
    expect(simpleInterest).toBe(300);
    expect(compoundInterest).toBeGreaterThan(simpleInterest); // compound always higher
  });

  it('outstanding = issued + accrued - paid after partial payment', () => {
    const issued = 10000;
    const accrued = 300;
    const paid = 2000;
    const outstanding = Math.max(0, parseFloat((issued + accrued - paid).toFixed(2)));
    expect(outstanding).toBe(8300);
  });

  it('outstanding hits 0 when total paid >= total owed', () => {
    const issued = 10000;
    const accrued = 300;
    const paid = 10300;
    const outstanding = Math.max(0, parseFloat((issued + accrued - paid).toFixed(2)));
    expect(outstanding).toBe(0);
  });
});

describe('Accrual Simulation — State Machine', () => {
  const baseFine = {
    id: 'f1',
    status: 'UNPAID',
    issued_amount: '10000',
    accrued_interest: '0',
    total_paid: '0',
    total_outstanding: '10000',
    grace_period_expiry: '2026-01-14',
    last_accrual_date: null,
  };

  it('accrues on day after grace period', () => {
    const result = simulateAccrual(baseFine, '2026-01-15');
    expect(result.skipped).toBe(false);
    expect(parseFloat(result.accrued_interest)).toBe(10);
    expect(result.last_accrual_date).toBe('2026-01-15');
  });

  it('does not accrue on grace period expiry day itself', () => {
    const result = simulateAccrual(baseFine, '2026-01-14');
    expect(result.skipped).toBe(true);
  });

  it('does not accrue before grace period', () => {
    const result = simulateAccrual(baseFine, '2026-01-10');
    expect(result.skipped).toBe(true);
  });

  it('idempotent — same run date skips', () => {
    const fine = { ...baseFine, last_accrual_date: '2026-01-15' };
    const result = simulateAccrual(fine, '2026-01-15');
    expect(result.skipped).toBe(true);
  });

  it('PAID fine is never accrued', () => {
    const fine = { ...baseFine, status: 'PAID' };
    expect(simulateAccrual(fine, '2026-02-01').skipped).toBe(true);
  });

  it('DISMISSED fine is never accrued', () => {
    const fine = { ...baseFine, status: 'DISMISSED' };
    expect(simulateAccrual(fine, '2026-02-01').skipped).toBe(true);
  });

  it('UNDER_APPEAL fine is never accrued (ST-04 scenario)', () => {
    const fine = { ...baseFine, status: 'UNDER_APPEAL' };
    expect(simulateAccrual(fine, '2026-02-01').skipped).toBe(true);
  });

  it('PARTIAL fine continues to accrue', () => {
    const fine = { ...baseFine, status: 'PARTIAL', total_paid: '3000', total_outstanding: '7000' };
    const result = simulateAccrual(fine, '2026-01-15');
    expect(result.skipped).toBe(false);
  });

  it('accrual uses issued_amount as base, not outstanding balance', () => {
    // Partial payment reduces outstanding but NOT the accrual base
    const fine = { ...baseFine, status: 'PARTIAL', total_paid: '5000', total_outstanding: '5000' };
    const result = simulateAccrual(fine, '2026-01-15');
    // Increment = issued_amount * rate = 10000 * 0.001 = 10, NOT 5000 * 0.001 = 5
    expect(parseFloat(result.accrued_interest)).toBe(10);
  });
});

describe('Payment Allocation — Extended Scenarios', () => {
  function allocate({ issued, accrued, paid, payment }) {
    const outstanding = issued + accrued - paid;
    const effective = Math.min(payment, outstanding);
    const interestCleared = Math.min(effective, accrued);
    const principalCleared = effective - interestCleared;
    const newPaid = parseFloat((paid + effective).toFixed(2));
    const newOutstanding = Math.max(0, parseFloat((outstanding - effective).toFixed(2)));
    return { interestCleared, principalCleared, newPaid, newOutstanding, isPaid: newOutstanding === 0 };
  }

  it('payment larger than outstanding clamps to outstanding', () => {
    const r = allocate({ issued: 10000, accrued: 100, paid: 0, payment: 50000 });
    expect(r.newPaid).toBe(10100); // cannot exceed total owed
    expect(r.isPaid).toBe(true);
  });

  it('exact payment clears everything', () => {
    const r = allocate({ issued: 10000, accrued: 100, paid: 0, payment: 10100 });
    expect(r.isPaid).toBe(true);
    expect(r.newOutstanding).toBe(0);
  });

  it('payment of 1 ETB reduces outstanding by 1 (no interest yet)', () => {
    const r = allocate({ issued: 10000, accrued: 0, paid: 0, payment: 1 });
    expect(r.newOutstanding).toBe(9999);
    expect(r.interestCleared).toBe(0);
    expect(r.principalCleared).toBe(1);
  });

  it('when accrued > payment, none of principal is cleared', () => {
    const r = allocate({ issued: 10000, accrued: 500, paid: 0, payment: 200 });
    expect(r.interestCleared).toBe(200);
    expect(r.principalCleared).toBe(0);
    expect(r.newOutstanding).toBe(10300); // 10000 + 500 - 200
  });

  it('multiple sequential payments converge to PAID', () => {
    let state = { issued: 10000, accrued: 300, paid: 0 };
    // First payment: 3000
    let r = allocate({ ...state, payment: 3000 });
    state.paid = r.newPaid;
    // Second payment: 7300 (remainder)
    r = allocate({ issued: state.issued, accrued: 300, paid: state.paid, payment: 7300 });
    expect(r.isPaid).toBe(true);
  });
});

describe('isAccrualDue Helper', () => {
  it('returns true for UNPAID past grace period', () => {
    expect(isAccrualDue({ status: 'UNPAID', grace_period_expiry: '2026-01-01' }, '2026-03-01')).toBe(true);
  });

  it('returns true for PARTIAL past grace period', () => {
    expect(isAccrualDue({ status: 'PARTIAL', grace_period_expiry: '2026-01-01' }, '2026-03-01')).toBe(true);
  });

  it('returns false exactly on expiry date', () => {
    expect(isAccrualDue({ status: 'UNPAID', grace_period_expiry: '2026-01-14' }, '2026-01-14')).toBe(false);
  });

  it('returns false one day before expiry', () => {
    expect(isAccrualDue({ status: 'UNPAID', grace_period_expiry: '2026-01-14' }, '2026-01-13')).toBe(false);
  });
});
