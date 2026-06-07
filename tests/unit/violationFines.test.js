'use strict';

/**
 * Unit tests for violation fine calculation and contractor score logic.
 * Pure computation tests — no DB required.
 */

const {
  CATEGORY_BASE_FINES,
  SEVERITY_MULTIPLIERS,
  CATEGORY_FINE_MULTIPLIERS,
} = require('../../src/models/Violation');

// Mirror the fine issuance formula from violation.service.js
function calculateFineAmount(category, severity, permitTypeMultiplier = 1.0) {
  const base = CATEGORY_BASE_FINES[category];
  const severityMult = SEVERITY_MULTIPLIERS[severity];
  return parseFloat((base * severityMult * permitTypeMultiplier).toFixed(2));
}

// Mirror contractor score logic
const SCORE_DECREMENTS = { MINOR: 5, MAJOR: 15, CRITICAL: 30 };
const SCORE_INCREMENTS = { MINOR: 3, MAJOR: 10, CRITICAL: 20 };
const HIGH_RISK_THRESHOLD = 40;

function applyViolationToScore(currentScore, severity) {
  const decrement = SCORE_DECREMENTS[severity] || 5;
  const newScore = Math.max(0, currentScore - decrement);
  return { score: newScore, riskFlag: newScore < HIGH_RISK_THRESHOLD ? 'HIGH_RISK' : 'NORMAL' };
}

function resolveViolationFromScore(currentScore, severity) {
  const increment = SCORE_INCREMENTS[severity] || 3;
  const newScore = Math.min(100, currentScore + increment);
  return { score: newScore, riskFlag: newScore < HIGH_RISK_THRESHOLD ? 'HIGH_RISK' : 'NORMAL' };
}

describe('Fine Amount Calculation', () => {
  describe('DOCUMENTATION category', () => {
    it('MINOR fine: 2000 * 1.0 * 1.0 = 2000', () => {
      expect(calculateFineAmount('DOCUMENTATION', 'MINOR', 1.0)).toBe(2000);
    });

    it('MAJOR fine: 2000 * 2.0 * 1.0 = 4000', () => {
      expect(calculateFineAmount('DOCUMENTATION', 'MAJOR', 1.0)).toBe(4000);
    });

    it('CRITICAL fine: 2000 * 4.0 * 1.0 = 8000', () => {
      expect(calculateFineAmount('DOCUMENTATION', 'CRITICAL', 1.0)).toBe(8000);
    });
  });

  describe('SAFETY_HAZARD category', () => {
    it('MINOR fine: 10000 * 1.0 * 1.5 = 15000', () => {
      expect(calculateFineAmount('SAFETY_HAZARD', 'MINOR', 1.5)).toBe(15000);
    });

    it('MAJOR fine: 10000 * 2.0 * 1.5 = 30000', () => {
      expect(calculateFineAmount('SAFETY_HAZARD', 'MAJOR', 1.5)).toBe(30000);
    });

    it('CRITICAL fine: 10000 * 4.0 * 1.5 = 60000', () => {
      expect(calculateFineAmount('SAFETY_HAZARD', 'CRITICAL', 1.5)).toBe(60000);
    });
  });

  describe('STRUCTURAL_DEVIATION category', () => {
    it('CRITICAL fine with 1.5x permit multiplier: 15000 * 4.0 * 1.5 = 90000', () => {
      expect(calculateFineAmount('STRUCTURAL_DEVIATION', 'CRITICAL', 1.5)).toBe(90000);
    });

    it('MINOR fine with 2.0x permit multiplier: 15000 * 1.0 * 2.0 = 30000', () => {
      expect(calculateFineAmount('STRUCTURAL_DEVIATION', 'MINOR', 2.0)).toBe(30000);
    });
  });

  describe('UNPERMITTED_WORK category (highest base fine)', () => {
    it('MINOR: 20000 * 1.0 * 1.0 = 20000', () => {
      expect(calculateFineAmount('UNPERMITTED_WORK', 'MINOR', 1.0)).toBe(20000);
    });

    it('CRITICAL: 20000 * 4.0 * 2.0 = 160000', () => {
      expect(calculateFineAmount('UNPERMITTED_WORK', 'CRITICAL', 2.0)).toBe(160000);
    });
  });

  describe('ENVIRONMENTAL category', () => {
    it('MAJOR with 1.5x: 8000 * 2.0 * 1.5 = 24000', () => {
      expect(calculateFineAmount('ENVIRONMENTAL', 'MAJOR', 1.5)).toBe(24000);
    });
  });

  it('permit type multiplier of 1.0 has no effect', () => {
    const withMult = calculateFineAmount('DOCUMENTATION', 'MINOR', 1.0);
    expect(withMult).toBe(CATEGORY_BASE_FINES.DOCUMENTATION * SEVERITY_MULTIPLIERS.MINOR * 1.0);
  });

  it('permit type multiplier scales proportionally', () => {
    const base = calculateFineAmount('SAFETY_HAZARD', 'MAJOR', 1.0);
    const scaled = calculateFineAmount('SAFETY_HAZARD', 'MAJOR', 2.0);
    expect(scaled).toBe(base * 2);
  });
});

describe('Contractor Compliance Score', () => {
  describe('Score decrements on violation', () => {
    it('MINOR violation decrements score by 5', () => {
      const { score } = applyViolationToScore(90, 'MINOR');
      expect(score).toBe(85);
    });

    it('MAJOR violation decrements score by 15', () => {
      const { score } = applyViolationToScore(90, 'MAJOR');
      expect(score).toBe(75);
    });

    it('CRITICAL violation decrements score by 30', () => {
      const { score } = applyViolationToScore(90, 'CRITICAL');
      expect(score).toBe(60);
    });

    it('score cannot go below 0', () => {
      const { score } = applyViolationToScore(5, 'CRITICAL');
      expect(score).toBe(0);
    });

    it('score stays at 0 when already 0', () => {
      const { score } = applyViolationToScore(0, 'MINOR');
      expect(score).toBe(0);
    });
  });

  describe('HIGH_RISK flagging', () => {
    it('score >= 40 keeps NORMAL flag', () => {
      const { riskFlag } = applyViolationToScore(50, 'MINOR'); // 50 - 5 = 45
      expect(riskFlag).toBe('NORMAL');
    });

    it('score below 40 sets HIGH_RISK flag', () => {
      const { riskFlag } = applyViolationToScore(45, 'MAJOR'); // 45 - 15 = 30
      expect(riskFlag).toBe('HIGH_RISK');
    });

    it('score exactly 40 is NORMAL (not HIGH_RISK)', () => {
      const { riskFlag } = applyViolationToScore(45, 'MINOR'); // 45 - 5 = 40
      expect(riskFlag).toBe('NORMAL');
    });

    it('score exactly 39 is HIGH_RISK', () => {
      const { score, riskFlag } = applyViolationToScore(44, 'MINOR'); // 44 - 5 = 39
      expect(score).toBe(39);
      expect(riskFlag).toBe('HIGH_RISK');
    });
  });

  describe('Score recovery on violation resolution (ST-10 fix)', () => {
    it('MINOR resolution increments score by 3', () => {
      const { score } = resolveViolationFromScore(30, 'MINOR');
      expect(score).toBe(33);
    });

    it('MAJOR resolution increments score by 10', () => {
      const { score } = resolveViolationFromScore(30, 'MAJOR');
      expect(score).toBe(40);
    });

    it('CRITICAL resolution increments score by 20', () => {
      const { score } = resolveViolationFromScore(30, 'CRITICAL');
      expect(score).toBe(50);
    });

    it('score cannot exceed 100', () => {
      const { score } = resolveViolationFromScore(95, 'CRITICAL'); // 95 + 20 = 115 → capped at 100
      expect(score).toBe(100);
    });

    it('recovery can lift contractor from HIGH_RISK to NORMAL', () => {
      const { score, riskFlag } = resolveViolationFromScore(35, 'MAJOR'); // 35 + 10 = 45
      expect(score).toBe(45);
      expect(riskFlag).toBe('NORMAL');
    });

    it('recovery on resolved CRITICAL violation returns significant score points', () => {
      const before = applyViolationToScore(100, 'CRITICAL'); // 100 - 30 = 70
      const after = resolveViolationFromScore(before.score, 'CRITICAL'); // 70 + 20 = 90
      expect(after.score).toBe(90);
    });
  });

  describe('Severity Constants Integrity', () => {
    it('all five violation categories have defined base fines', () => {
      const categories = ['STRUCTURAL_DEVIATION', 'SAFETY_HAZARD', 'ENVIRONMENTAL', 'UNPERMITTED_WORK', 'DOCUMENTATION'];
      categories.forEach((c) => {
        expect(CATEGORY_BASE_FINES[c]).toBeGreaterThan(0);
      });
    });

    it('severity multipliers increase from MINOR to CRITICAL', () => {
      expect(SEVERITY_MULTIPLIERS.MINOR).toBeLessThan(SEVERITY_MULTIPLIERS.MAJOR);
      expect(SEVERITY_MULTIPLIERS.MAJOR).toBeLessThan(SEVERITY_MULTIPLIERS.CRITICAL);
    });

    it('UNPERMITTED_WORK has the highest base fine', () => {
      const maxFine = Math.max(...Object.values(CATEGORY_BASE_FINES));
      expect(CATEGORY_BASE_FINES.UNPERMITTED_WORK).toBe(maxFine);
    });

    it('DOCUMENTATION has the lowest base fine', () => {
      const minFine = Math.min(...Object.values(CATEGORY_BASE_FINES));
      expect(CATEGORY_BASE_FINES.DOCUMENTATION).toBe(minFine);
    });
  });
});
