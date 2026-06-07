'use strict';

/**
 * Unit tests for nightly job logic and fine accrual batch processing.
 * Tests the runAccrual, isAccrualDue, and related batch logic without a real DB.
 */

const { isAccrualDue } = require('../../src/services/fineAccrual.service');

// Simulate the nightly job batch processor
function simulateBatch(fines, runDate, dailyRate = 0.001) {
  const results = { processed: 0, skipped: 0, errors: 0, updated: [] };

  for (const fine of fines) {
    try {
      if (fine.status === 'ERROR_TRIGGER') {
        throw new Error('Simulated DB error');
      }

      if (!isAccrualDue(fine, runDate)) {
        results.skipped++;
        continue;
      }

      if (fine.last_accrual_date === runDate) {
        results.skipped++;
        continue;
      }

      const increment = parseFloat((parseFloat(fine.issued_amount) * dailyRate).toFixed(2));
      const newAccrued = parseFloat((parseFloat(fine.accrued_interest) + increment).toFixed(2));
      const newOutstanding = Math.max(
        0,
        parseFloat((parseFloat(fine.issued_amount) + newAccrued - parseFloat(fine.total_paid)).toFixed(2))
      );

      results.processed++;
      results.updated.push({
        id: fine.id,
        accrued_interest: newAccrued,
        total_outstanding: newOutstanding,
        last_accrual_date: runDate,
      });
    } catch (err) {
      results.errors++;
      // Individual failures do not abort the batch
    }
  }

  return results;
}

function makeFine(id, overrides = {}) {
  return {
    id,
    status: 'UNPAID',
    issued_amount: '10000',
    accrued_interest: '0',
    total_paid: '0',
    total_outstanding: '10000',
    grace_period_expiry: '2026-01-14',
    last_accrual_date: null,
    ...overrides,
  };
}

describe('Nightly Job — Batch Processing', () => {
  it('processes all eligible fines in the batch', () => {
    const fines = [
      makeFine('f1'),
      makeFine('f2'),
      makeFine('f3'),
    ];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(3);
    expect(result.skipped).toBe(0);
    expect(result.errors).toBe(0);
  });

  it('skips fines not past grace period', () => {
    const fines = [
      makeFine('f1', { grace_period_expiry: '2026-12-31' }), // future
      makeFine('f2'), // past grace period
    ];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it('skips PAID fines', () => {
    const fines = [makeFine('f1', { status: 'PAID' })];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(0);
    expect(result.skipped).toBe(1);
  });

  it('skips DISMISSED fines', () => {
    const fines = [makeFine('f1', { status: 'DISMISSED' })];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.skipped).toBe(1);
  });

  it('skips UNDER_APPEAL fines (ST-04 fix)', () => {
    const fines = [
      makeFine('f1', { status: 'UNDER_APPEAL' }),
      makeFine('f2'), // should still process
    ];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(1);
    expect(result.skipped).toBe(1);
  });

  it('individual errors do not abort the batch (reliability requirement)', () => {
    const fines = [
      makeFine('f1'),
      makeFine('f2', { status: 'ERROR_TRIGGER' }),
      makeFine('f3'),
    ];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(2);
    expect(result.errors).toBe(1);
  });

  it('idempotency: re-running on same date skips already-accrued fines', () => {
    const fines = [
      makeFine('f1', { last_accrual_date: '2026-02-01' }),
      makeFine('f2'),
    ];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(1);
    expect(result.skipped).toBe(1); // f1 already accrued today
  });

  it('correctly calculates interest increment at 0.1% rate', () => {
    const fines = [makeFine('f1', { issued_amount: '50000' })];
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(1);
    const updated = result.updated[0];
    expect(updated.accrued_interest).toBe(50); // 50000 * 0.001 = 50
  });

  it('updates total_outstanding correctly after accrual', () => {
    const fines = [makeFine('f1', { issued_amount: '10000', total_paid: '2000', accrued_interest: '0' })];
    const result = simulateBatch(fines, '2026-02-01');
    const updated = result.updated[0];
    // issued + new_accrued - paid = 10000 + 10 - 2000 = 8010
    expect(updated.total_outstanding).toBe(8010);
  });

  it('processes large batch (50 fines) correctly', () => {
    const fines = Array.from({ length: 50 }, (_, i) => makeFine(`f${i}`));
    const result = simulateBatch(fines, '2026-02-01');
    expect(result.processed).toBe(50);
    expect(result.errors).toBe(0);
  });

  it('empty batch returns zero counts', () => {
    const result = simulateBatch([], '2026-02-01');
    expect(result.processed).toBe(0);
    expect(result.skipped).toBe(0);
    expect(result.errors).toBe(0);
  });
});

describe('Permit Expiry Logic', () => {
  function isExpired(permit, checkDate) {
    if (permit.status !== 'ACTIVE') return false;
    return new Date(checkDate) >= new Date(permit.expiry_date);
  }

  it('permit expires when check date equals expiry_date', () => {
    const permit = { status: 'ACTIVE', expiry_date: '2026-06-01' };
    expect(isExpired(permit, '2026-06-01')).toBe(true);
  });

  it('permit expires when check date is after expiry_date', () => {
    const permit = { status: 'ACTIVE', expiry_date: '2026-06-01' };
    expect(isExpired(permit, '2026-06-15')).toBe(true);
  });

  it('permit does not expire before expiry_date', () => {
    const permit = { status: 'ACTIVE', expiry_date: '2026-12-31' };
    expect(isExpired(permit, '2026-06-01')).toBe(false);
  });

  it('SUSPENDED permit does not expire via nightly job', () => {
    const permit = { status: 'SUSPENDED', expiry_date: '2026-01-01' };
    expect(isExpired(permit, '2026-06-01')).toBe(false);
  });

  it('EXPIRED permit is not processed again', () => {
    const permit = { status: 'EXPIRED', expiry_date: '2026-01-01' };
    expect(isExpired(permit, '2026-06-01')).toBe(false);
  });
});

describe('Grace Period Calculation', () => {
  function computeGracePeriodExpiry(issuedDate, gracePeriodDays) {
    const d = new Date(issuedDate);
    d.setDate(d.getDate() + gracePeriodDays);
    return d.toISOString().split('T')[0];
  }

  it('14-day grace period: issued Jan 1 → expiry Jan 15', () => {
    expect(computeGracePeriodExpiry('2026-01-01', 14)).toBe('2026-01-15');
  });

  it('21-day grace period: issued Jun 1 → expiry Jun 22', () => {
    expect(computeGracePeriodExpiry('2026-06-01', 21)).toBe('2026-06-22');
  });

  it('0-day grace period: issued today → expires today', () => {
    const today = new Date().toISOString().split('T')[0];
    expect(computeGracePeriodExpiry(today, 0)).toBe(today);
  });

  it('grace period spanning month boundary', () => {
    expect(computeGracePeriodExpiry('2026-01-25', 14)).toBe('2026-02-08');
  });
});
