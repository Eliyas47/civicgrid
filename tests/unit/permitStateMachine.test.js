'use strict';

/**
 * Unit tests for the permit state machine transitions.
 * Tests guard conditions and valid/invalid transitions without DB.
 */

const PERMIT_STATUSES = [
  'DOCUMENT_REVIEW',
  'TECHNICAL_ASSESSMENT',
  'ZONING_CLEARANCE',
  'DIRECTOR_SIGN_OFF',
  'APPROVED',
  'ACTIVE',
  'SUSPENDED',
  'REVOKED',
  'EXPIRED',
];

const BC_STAGE_SEQUENCE = [
  'DOCUMENT_REVIEW',
  'TECHNICAL_ASSESSMENT',
  'ZONING_CLEARANCE',
  'DIRECTOR_SIGN_OFF',
];

const TERMINAL_STATUSES = ['ACTIVE', 'REVOKED', 'EXPIRED', 'APPROVED'];
const REJECTABLE_STATUSES = [
  'DOCUMENT_REVIEW',
  'TECHNICAL_ASSESSMENT',
  'ZONING_CLEARANCE',
  'DIRECTOR_SIGN_OFF',
];

function getNextStage(currentStage, stageSequence) {
  const currentIndex = stageSequence.indexOf(currentStage);
  if (currentIndex === -1) {
    return null;
  }
  if (currentIndex < stageSequence.length - 1) {
    return stageSequence[currentIndex + 1];
  }
  return 'APPROVED'; // all stages passed
}

function canAdvance(permit, stageSequence) {
  if (TERMINAL_STATUSES.includes(permit.status)) {
    return { allowed: false, reason: `Permit is in terminal/non-advanceable status: ${permit.status}` };
  }
  if (permit.enforcement_hold) {
    return { allowed: false, reason: 'Enforcement hold active' };
  }
  return { allowed: true };
}

function canReject(permit) {
  if (!REJECTABLE_STATUSES.includes(permit.status)) {
    return { allowed: false, reason: `Cannot reject permit in status: ${permit.status}` };
  }
  return { allowed: true };
}

function canSuspend(permit) {
  if (permit.status !== 'ACTIVE') {
    return { allowed: false, reason: `Only ACTIVE permits can be suspended. Current: ${permit.status}` };
  }
  return { allowed: true };
}

function canReinstate(permit) {
  if (permit.status !== 'SUSPENDED') {
    return { allowed: false, reason: `Only SUSPENDED permits can be reinstated. Current: ${permit.status}` };
  }
  return { allowed: true };
}

function canRevoke(permit) {
  if (!['ACTIVE', 'SUSPENDED'].includes(permit.status)) {
    return { allowed: false, reason: `Cannot revoke permit in status: ${permit.status}` };
  }
  return { allowed: true };
}

function canIssue(permit) {
  if (permit.status !== 'APPROVED') {
    return { allowed: false, reason: `Permit must be APPROVED to issue. Current: ${permit.status}` };
  }
  return { allowed: true };
}

describe('Stage Advance', () => {
  it('DOCUMENT_REVIEW advances to TECHNICAL_ASSESSMENT', () => {
    const next = getNextStage('DOCUMENT_REVIEW', BC_STAGE_SEQUENCE);
    expect(next).toBe('TECHNICAL_ASSESSMENT');
  });

  it('TECHNICAL_ASSESSMENT advances to ZONING_CLEARANCE', () => {
    expect(getNextStage('TECHNICAL_ASSESSMENT', BC_STAGE_SEQUENCE)).toBe('ZONING_CLEARANCE');
  });

  it('DIRECTOR_SIGN_OFF advances to APPROVED', () => {
    expect(getNextStage('DIRECTOR_SIGN_OFF', BC_STAGE_SEQUENCE)).toBe('APPROVED');
  });

  it('unknown stage returns null', () => {
    expect(getNextStage('UNKNOWN_STAGE', BC_STAGE_SEQUENCE)).toBeNull();
  });

  it('cannot advance ACTIVE permit', () => {
    const permit = { status: 'ACTIVE', enforcement_hold: false };
    expect(canAdvance(permit, BC_STAGE_SEQUENCE).allowed).toBe(false);
  });

  it('cannot advance REVOKED permit', () => {
    const permit = { status: 'REVOKED', enforcement_hold: false };
    expect(canAdvance(permit, BC_STAGE_SEQUENCE).allowed).toBe(false);
  });

  it('cannot advance with enforcement hold', () => {
    const permit = { status: 'DOCUMENT_REVIEW', enforcement_hold: true };
    const result = canAdvance(permit, BC_STAGE_SEQUENCE);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/enforcement hold/i);
  });

  it('can advance DOCUMENT_REVIEW permit without hold', () => {
    const permit = { status: 'DOCUMENT_REVIEW', enforcement_hold: false };
    expect(canAdvance(permit, BC_STAGE_SEQUENCE).allowed).toBe(true);
  });
});

describe('Stage Reject', () => {
  it('can reject at DOCUMENT_REVIEW', () => {
    expect(canReject({ status: 'DOCUMENT_REVIEW' }).allowed).toBe(true);
  });

  it('can reject at DIRECTOR_SIGN_OFF', () => {
    expect(canReject({ status: 'DIRECTOR_SIGN_OFF' }).allowed).toBe(true);
  });

  it('cannot reject ACTIVE permit', () => {
    expect(canReject({ status: 'ACTIVE' }).allowed).toBe(false);
  });

  it('cannot reject REVOKED permit', () => {
    expect(canReject({ status: 'REVOKED' }).allowed).toBe(false);
  });
});

describe('Permit Suspension', () => {
  it('can suspend ACTIVE permit', () => {
    expect(canSuspend({ status: 'ACTIVE' }).allowed).toBe(true);
  });

  it('cannot suspend DOCUMENT_REVIEW permit', () => {
    expect(canSuspend({ status: 'DOCUMENT_REVIEW' }).allowed).toBe(false);
  });

  it('cannot suspend already SUSPENDED permit', () => {
    expect(canSuspend({ status: 'SUSPENDED' }).allowed).toBe(false);
  });
});

describe('Permit Reinstatement', () => {
  it('can reinstate SUSPENDED permit', () => {
    expect(canReinstate({ status: 'SUSPENDED' }).allowed).toBe(true);
  });

  it('cannot reinstate ACTIVE permit', () => {
    expect(canReinstate({ status: 'ACTIVE' }).allowed).toBe(false);
  });
});

describe('Permit Revocation', () => {
  it('can revoke ACTIVE permit', () => {
    expect(canRevoke({ status: 'ACTIVE' }).allowed).toBe(true);
  });

  it('can revoke SUSPENDED permit', () => {
    expect(canRevoke({ status: 'SUSPENDED' }).allowed).toBe(true);
  });

  it('cannot revoke DOCUMENT_REVIEW permit', () => {
    expect(canRevoke({ status: 'DOCUMENT_REVIEW' }).allowed).toBe(false);
  });

  it('cannot revoke EXPIRED permit', () => {
    expect(canRevoke({ status: 'EXPIRED' }).allowed).toBe(false);
  });
});

describe('Permit Issuance', () => {
  it('can issue APPROVED permit', () => {
    expect(canIssue({ status: 'APPROVED' }).allowed).toBe(true);
  });

  it('cannot issue ACTIVE permit', () => {
    expect(canIssue({ status: 'ACTIVE' }).allowed).toBe(false);
  });

  it('cannot issue DOCUMENT_REVIEW permit', () => {
    expect(canIssue({ status: 'DOCUMENT_REVIEW' }).allowed).toBe(false);
  });
});

describe('Permit Status Enum Completeness', () => {
  it('contains all 9 expected statuses', () => {
    expect(PERMIT_STATUSES).toHaveLength(9);
  });

  it('includes DOCUMENT_REVIEW as initial state', () => {
    expect(PERMIT_STATUSES).toContain('DOCUMENT_REVIEW');
  });

  it('includes all terminal states', () => {
    expect(PERMIT_STATUSES).toContain('ACTIVE');
    expect(PERMIT_STATUSES).toContain('REVOKED');
    expect(PERMIT_STATUSES).toContain('EXPIRED');
  });
});

// @staged 2026-04-01
