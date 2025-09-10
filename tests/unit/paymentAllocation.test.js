'use strict';

/**
 * Unit tests for fine payment allocation logic.
 * Allocation order: accrued_interest first, then principal.
 */

function allocatePayment({ issuedAmount, accruedInterest, totalPaid, paymentAmount }) {
  const currentOutstanding = issuedAmount + accruedInterest - totalPaid;

  // Clamp payment to outstanding
  const effectivePayment = Math.min(paymentAmount, currentOutstanding);

  // Step 1: Clear interest first
  const interestCleared = Math.min(effectivePayment, accruedInterest);
  // Step 2: Remainder goes to principal
  const principalCleared = effectivePayment - interestCleared;

  const newTotalPaid = parseFloat((totalPaid + effectivePayment).toFixed(2));
  const newOutstanding = Math.max(0, parseFloat((currentOutstanding - effectivePayment).toFixed(2)));
  const isPaid = newOutstanding === 0;

  return {
    interestCleared: parseFloat(interestCleared.toFixed(2)),
    principalCleared: parseFloat(principalCleared.toFixed(2)),
    newTotalPaid,
    newOutstanding,
    isPaid,
  };
}

describe('Fine Payment Allocation', () => {
  // TC-012: Payment allocated to interest first, then principal
  it('TC-012: payment covers interest first then reduces principal', () => {
    const result = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 300,
      totalPaid: 0,
      paymentAmount: 500,
    });

    expect(result.interestCleared).toBe(300); // all interest cleared
    expect(result.principalCleared).toBe(200); // remainder to principal
    expect(result.newTotalPaid).toBe(500);
    expect(result.newOutstanding).toBe(9800); // 10000 + 300 - 500 = 9800
  });

  // TC-013: Payment equal to accrued_interest only does not clear principal
  it('TC-013: payment exactly equal to accrued interest clears interest but not principal', () => {
    const result = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 300,
      totalPaid: 0,
      paymentAmount: 300,
    });

    expect(result.interestCleared).toBe(300);
    expect(result.principalCleared).toBe(0);
    expect(result.newOutstanding).toBe(10000); // principal untouched
    expect(result.isPaid).toBe(false);
  });

  it('over-payment clamps to outstanding balance', () => {
    const result = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 0,
      totalPaid: 0,
      paymentAmount: 15000, // more than owed
    });

    expect(result.newTotalPaid).toBe(10000); // capped
    expect(result.newOutstanding).toBe(0);
    expect(result.isPaid).toBe(true);
  });

  it('payment clears fine when exactly equal to outstanding', () => {
    const result = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 100,
      totalPaid: 0,
      paymentAmount: 10100,
    });

    expect(result.newOutstanding).toBe(0);
    expect(result.isPaid).toBe(true);
    expect(result.interestCleared).toBe(100);
    expect(result.principalCleared).toBe(10000);
  });

  it('partial payment with no accrued interest clears only principal', () => {
    const result = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 0,
      totalPaid: 0,
      paymentAmount: 4000,
    });

    expect(result.interestCleared).toBe(0);
    expect(result.principalCleared).toBe(4000);
    expect(result.newOutstanding).toBe(6000);
    expect(result.isPaid).toBe(false);
  });

  it('second payment after partial does not re-clear already-cleared interest', () => {
    // First payment clears interest
    const first = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 300,
      totalPaid: 0,
      paymentAmount: 300,
    });
    expect(first.interestCleared).toBe(300);
    expect(first.newOutstanding).toBe(10000);

    // Second payment — no more accrued interest (simplified: interest doesn't grow in this test)
    const second = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 0, // no new interest accrued since
      totalPaid: first.newTotalPaid,
      paymentAmount: 5000,
    });
    expect(second.interestCleared).toBe(0);
    expect(second.principalCleared).toBe(5000);
  });

  it('payment of zero does not change outstanding', () => {
    const result = allocatePayment({
      issuedAmount: 10000,
      accruedInterest: 0,
      totalPaid: 0,
      paymentAmount: 0,
    });
    expect(result.newOutstanding).toBe(10000);
    expect(result.isPaid).toBe(false);
  });
});

// @staged 2025-09-10
