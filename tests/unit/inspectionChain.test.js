'use strict';

/**
 * Unit tests for inspection chain logic (pure functions, no DB).
 */

// Simulate the sequence-guard check used in inspection.service.js
function canSchedule(inspections, targetSequence) {
  if (targetSequence === 1) {
    return { allowed: true };
  }

  const prevSequence = targetSequence - 1;
  // Must look up by sequence field, not array index (the core bug ST-06 addressed)
  const prevInspection = inspections.find((i) => i.sequence === prevSequence);

  if (!prevInspection) {
    return { allowed: false, reason: `Previous inspection sequence ${prevSequence} not found` };
  }

  if (prevInspection.status !== 'PASSED' && prevInspection.status !== 'SKIPPED') {
    return {
      allowed: false,
      reason: `Previous phase (sequence ${prevSequence}) is ${prevInspection.status}, must be PASSED or SKIPPED`,
    };
  }

  return { allowed: true };
}

// Simulate DEFERRED outcome side effects
function applyDeferredOutcome(inspection) {
  return {
    ...inspection,
    status: 'PENDING',
    scheduled_date: null,   // must be cleared
    inspector_id: null,     // must be cleared (ST-07 fix)
    outcome_notes: inspection.outcome_notes || 'Inspection deferred.',
  };
}

// Simulate chain initialisation
function initChain(permitId, issuedDate, inspectionChainConfig) {
  return inspectionChainConfig.map((item) => ({
    permit_id: permitId,
    sequence: item.sequence,
    phase: item.phase,
    status: 'PENDING',
    scheduling_window_opens: item.sequence === 1 ? issuedDate : null,
    inspector_id: null,
    scheduled_date: null,
  }));
}

describe('Inspection Sequence Guard', () => {
  it('phase 1 can always be scheduled', () => {
    const inspections = [
      { sequence: 1, phase: 'FOUNDATION', status: 'PENDING' },
    ];
    expect(canSchedule(inspections, 1).allowed).toBe(true);
  });

  it('phase 2 can be scheduled when phase 1 is PASSED', () => {
    const inspections = [
      { sequence: 1, phase: 'FOUNDATION', status: 'PASSED' },
      { sequence: 2, phase: 'FRAMING', status: 'PENDING' },
    ];
    expect(canSchedule(inspections, 2).allowed).toBe(true);
  });

  it('phase 2 cannot be scheduled when phase 1 is PENDING', () => {
    const inspections = [
      { sequence: 1, phase: 'FOUNDATION', status: 'PENDING' },
      { sequence: 2, phase: 'FRAMING', status: 'PENDING' },
    ];
    const result = canSchedule(inspections, 2);
    expect(result.allowed).toBe(false);
    expect(result.reason).toMatch(/PENDING/);
  });

  it('phase 2 cannot be scheduled when phase 1 is FAILED', () => {
    const inspections = [
      { sequence: 1, phase: 'FOUNDATION', status: 'FAILED' },
      { sequence: 2, phase: 'FRAMING', status: 'PENDING' },
    ];
    expect(canSchedule(inspections, 2).allowed).toBe(false);
  });

  it('phase 2 can be scheduled when phase 1 is SKIPPED', () => {
    const inspections = [
      { sequence: 1, phase: 'FOUNDATION', status: 'SKIPPED' },
      { sequence: 2, phase: 'FRAMING', status: 'PENDING' },
    ];
    expect(canSchedule(inspections, 2).allowed).toBe(true);
  });

  it('uses sequence field not array index for lookup', () => {
    // ST-06: if records came back insertion-order (not sequence order),
    // index 0 might be sequence 2, sequence 1 might be at index 1
    // The guard must find by sequence field, not array position
    const shuffled = [
      { sequence: 2, phase: 'FRAMING', status: 'PENDING' },   // index 0
      { sequence: 1, phase: 'FOUNDATION', status: 'PENDING' }, // index 1
    ];

    // Array index 0 is sequence 2 (PENDING), but the previous of sequence 2 is sequence 1 (also PENDING)
    const result = canSchedule(shuffled, 2);
    expect(result.allowed).toBe(false); // phase 1 is PENDING
  });

  it('correctly allows phase 3 when phase 2 PASSED even if records are shuffled', () => {
    const shuffled = [
      { sequence: 3, phase: 'PLUMBING', status: 'PENDING' },  // index 0
      { sequence: 1, phase: 'FOUNDATION', status: 'PASSED' }, // index 1
      { sequence: 2, phase: 'FRAMING', status: 'PASSED' },    // index 2
    ];

    expect(canSchedule(shuffled, 3).allowed).toBe(true);
  });
});

describe('DEFERRED Outcome Side Effects', () => {
  it('clears scheduled_date on DEFERRED outcome', () => {
    const inspection = {
      id: 'insp-1',
      sequence: 1,
      phase: 'FOUNDATION',
      status: 'SCHEDULED',
      scheduled_date: '2026-07-10',
      inspector_id: 'user-inspector-1',
    };

    const result = applyDeferredOutcome(inspection);
    expect(result.status).toBe('PENDING');
    expect(result.scheduled_date).toBeNull();
  });

  it('clears inspector_id on DEFERRED outcome (ST-07 fix)', () => {
    const inspection = {
      sequence: 1,
      phase: 'FOUNDATION',
      status: 'SCHEDULED',
      scheduled_date: '2026-07-10',
      inspector_id: 'user-inspector-1',
    };

    const result = applyDeferredOutcome(inspection);
    expect(result.inspector_id).toBeNull();
  });

  it('sets outcome_notes when provided', () => {
    const inspection = { sequence: 1, phase: 'FOUNDATION', status: 'SCHEDULED', inspector_id: 'u1', scheduled_date: '2026-07-10' };
    const result = applyDeferredOutcome({ ...inspection, outcome_notes: 'Site inaccessible.' });
    expect(result.outcome_notes).toBe('Site inaccessible.');
  });

  it('defaults outcome_notes when not provided', () => {
    const inspection = { sequence: 1, phase: 'FOUNDATION', status: 'SCHEDULED', inspector_id: 'u1', scheduled_date: '2026-07-10', outcome_notes: null };
    const result = applyDeferredOutcome(inspection);
    expect(result.outcome_notes).toBe('Inspection deferred.');
  });
});

describe('Inspection Chain Initialisation', () => {
  const bcChain = [
    { sequence: 1, phase: 'FOUNDATION' },
    { sequence: 2, phase: 'FRAMING' },
    { sequence: 3, phase: 'PLUMBING' },
    { sequence: 4, phase: 'ELECTRICAL' },
    { sequence: 5, phase: 'FINAL' },
  ];

  it('creates correct number of inspection records', () => {
    const records = initChain('permit-1', '2026-07-01', bcChain);
    expect(records).toHaveLength(5);
  });

  it('all records start with PENDING status', () => {
    const records = initChain('permit-1', '2026-07-01', bcChain);
    expect(records.every((r) => r.status === 'PENDING')).toBe(true);
  });

  it('only phase 1 has scheduling_window_opens set', () => {
    const records = initChain('permit-1', '2026-07-01', bcChain);
    expect(records[0].scheduling_window_opens).toBe('2026-07-01');
    records.slice(1).forEach((r) => {
      expect(r.scheduling_window_opens).toBeNull();
    });
  });

  it('phases are in correct sequence order', () => {
    const records = initChain('permit-1', '2026-07-01', bcChain);
    const sequences = records.map((r) => r.sequence);
    expect(sequences).toEqual([1, 2, 3, 4, 5]);
  });

  it('handles empty chain gracefully', () => {
    const records = initChain('permit-1', '2026-07-01', []);
    expect(records).toHaveLength(0);
  });

  it('assigns correct permit_id to all records', () => {
    const records = initChain('permit-abc', '2026-07-01', bcChain);
    expect(records.every((r) => r.permit_id === 'permit-abc')).toBe(true);
  });
});

describe('Fine Multiplier Calculations', () => {
  const CATEGORY_BASE_FINES = {
    STRUCTURAL_DEVIATION: 15000,
    SAFETY_HAZARD: 10000,
    ENVIRONMENTAL: 8000,
    UNPERMITTED_WORK: 20000,
    DOCUMENTATION: 2000,
  };

  const SEVERITY_MULTIPLIERS = { MINOR: 1.0, MAJOR: 2.0, CRITICAL: 4.0 };

  function calculateFine(category, severity, permitTypeMultiplier) {
    const base = CATEGORY_BASE_FINES[category];
    const severityMult = SEVERITY_MULTIPLIERS[severity];
    return parseFloat((base * severityMult * permitTypeMultiplier).toFixed(2));
  }

  it('DOCUMENTATION MINOR with 1.5x permit multiplier = 3000', () => {
    expect(calculateFine('DOCUMENTATION', 'MINOR', 1.5)).toBe(3000);
  });

  it('SAFETY_HAZARD CRITICAL with 1.5x permit multiplier = 60000', () => {
    expect(calculateFine('SAFETY_HAZARD', 'CRITICAL', 1.5)).toBe(60000);
  });

  it('UNPERMITTED_WORK MAJOR with 2.0x permit multiplier = 80000', () => {
    expect(calculateFine('UNPERMITTED_WORK', 'MAJOR', 2.0)).toBe(80000);
  });

  it('multiplier of 1.0 (no permit type adjustment) = base x severity only', () => {
    expect(calculateFine('ENVIRONMENTAL', 'MINOR', 1.0)).toBe(8000);
    expect(calculateFine('ENVIRONMENTAL', 'MAJOR', 1.0)).toBe(16000);
    expect(calculateFine('ENVIRONMENTAL', 'CRITICAL', 1.0)).toBe(32000);
  });
});

// @staged 2026-04-02
