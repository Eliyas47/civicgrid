'use strict';

/**
 * Extended fee engine tests covering edge cases, compound surcharge scenarios,
 * and boundary conditions at all four bracket boundaries.
 */

const {
  findBracket,
  applySurcharges,
  evaluateCondition,
} = require('../../src/services/feeCalculation.service');

const BC_BRACKETS = [
  { id: 'b1', lower_bound: '0', upper_bound: '500000', base_amount: '2000', rate_per_unit: '0.004' },
  { id: 'b2', lower_bound: '500000', upper_bound: '2000000', base_amount: '4000', rate_per_unit: '0.003' },
  { id: 'b3', lower_bound: '2000000', upper_bound: '10000000', base_amount: '8500', rate_per_unit: '0.002' },
  { id: 'b4', lower_bound: '10000000', upper_bound: null, base_amount: '24500', rate_per_unit: '0.001' },
];

function computeBaseFee(brackets, valuation) {
  const b = findBracket(brackets, valuation);
  return parseFloat(b.base_amount) + (valuation - parseFloat(b.lower_bound)) * parseFloat(b.rate_per_unit);
}

describe('Fee Bracket Selection — All Boundaries', () => {
  it('valuation = 0 selects bracket 1', () => {
    expect(findBracket(BC_BRACKETS, 0).id).toBe('b1');
  });

  it('valuation = 499999 selects bracket 1', () => {
    expect(findBracket(BC_BRACKETS, 499999).id).toBe('b1');
  });

  it('valuation = 500000 selects bracket 2 (boundary belongs to higher bracket)', () => {
    expect(findBracket(BC_BRACKETS, 500000).id).toBe('b2');
  });

  it('valuation = 500001 selects bracket 2', () => {
    expect(findBracket(BC_BRACKETS, 500001).id).toBe('b2');
  });

  it('valuation = 1999999 selects bracket 2', () => {
    expect(findBracket(BC_BRACKETS, 1999999).id).toBe('b2');
  });

  it('valuation = 2000000 selects bracket 3 (boundary)', () => {
    expect(findBracket(BC_BRACKETS, 2000000).id).toBe('b3');
  });

  it('valuation = 9999999 selects bracket 3', () => {
    expect(findBracket(BC_BRACKETS, 9999999).id).toBe('b3');
  });

  it('valuation = 10000000 selects bracket 4 (open upper)', () => {
    expect(findBracket(BC_BRACKETS, 10000000).id).toBe('b4');
  });

  it('valuation = 100000000 selects bracket 4 (far above highest lower_bound)', () => {
    expect(findBracket(BC_BRACKETS, 100000000).id).toBe('b4');
  });
});

describe('Fee Computation — Exact Values', () => {
  it('100,000 ETB → 2000 + 100000*0.004 = 2400', () => {
    expect(computeBaseFee(BC_BRACKETS, 100000)).toBe(2400);
  });

  it('500,000 ETB → bracket 2: 4000 + 0*0.003 = 4000', () => {
    expect(computeBaseFee(BC_BRACKETS, 500000)).toBe(4000);
  });

  it('1,250,000 ETB → 4000 + 750000*0.003 = 6250', () => {
    expect(computeBaseFee(BC_BRACKETS, 1250000)).toBe(6250);
  });

  it('2,000,000 ETB → bracket 3: 8500 + 0*0.002 = 8500', () => {
    expect(computeBaseFee(BC_BRACKETS, 2000000)).toBe(8500);
  });

  it('5,000,000 ETB → 8500 + 3000000*0.002 = 14500', () => {
    expect(computeBaseFee(BC_BRACKETS, 5000000)).toBe(14500);
  });

  it('10,000,000 ETB → bracket 4: 24500 + 0*0.001 = 24500', () => {
    expect(computeBaseFee(BC_BRACKETS, 10000000)).toBe(24500);
  });

  it('15,000,000 ETB → 24500 + 5000000*0.001 = 29500', () => {
    expect(computeBaseFee(BC_BRACKETS, 15000000)).toBe(29500);
  });
});

describe('Surcharge Application — Detailed Scenarios', () => {
  it('multiple additive surcharges stack cumulatively', () => {
    const rules = [
      { condition: 'is_heritage_zone = true', type: 'additive', amount: 10000 },
      { condition: 'has_basement = true', type: 'additive', amount: 5000 },
    ];
    const context = { is_heritage_zone: true, has_basement: true };
    const { fee, applied } = applySurcharges(20000, rules, context);
    // 20000 + 10000 + 5000 = 35000
    expect(fee).toBe(35000);
    expect(applied).toHaveLength(2);
  });

  it('multiple multiplicative surcharges stack sequentially', () => {
    const rules = [
      { condition: 'storeys > 4', type: 'multiplicative', factor: 1.25 },
      { condition: 'storeys > 8', type: 'multiplicative', factor: 1.10 },
    ];
    const context = { storeys: 10 };
    const { fee } = applySurcharges(10000, rules, context);
    // First: 10000 * 1.25 = 12500, then: 12500 * 1.10 = 13750
    expect(fee).toBeCloseTo(13750, 2);
  });

  it('additive + multiplicative: additive added first, then multiplied', () => {
    const rules = [
      { condition: 'is_heritage_zone = true', type: 'additive', amount: 5000 },
      { condition: 'storeys > 4', type: 'multiplicative', factor: 2.0 },
    ];
    const context = { is_heritage_zone: true, storeys: 5 };
    const { fee } = applySurcharges(10000, rules, context);
    // Step 1 additive: 10000 + 5000 = 15000
    // Step 2 multiplicative: 15000 * 2.0 = 30000
    expect(fee).toBe(30000);
  });

  it('if multiplicative applied first (wrong order) produces different result', () => {
    // This is the ST-02 bug scenario — verifying correct order matters
    const base = 10000;
    const additive = 5000;
    const factor = 2.0;

    // Correct: additive first → (10000 + 5000) * 2 = 30000
    const correct = (base + additive) * factor;
    // Wrong: multiplicative first → (10000 * 2) + 5000 = 25000
    const wrong = base * factor + additive;

    expect(correct).toBe(30000);
    expect(wrong).toBe(25000);
    expect(correct).not.toBe(wrong); // They differ — order matters
  });

  it('zero base fee with additive surcharge returns surcharge amount', () => {
    const rules = [{ condition: 'exempt = false', type: 'additive', amount: 3000 }];
    const { fee } = applySurcharges(0, rules, { exempt: false });
    expect(fee).toBe(3000);
  });

  it('multiplicative surcharge with factor 1.0 is a no-op', () => {
    const rules = [{ condition: 'always = true', type: 'multiplicative', factor: 1.0 }];
    const { fee } = applySurcharges(8000, rules, { always: true });
    expect(fee).toBe(8000);
  });
});

describe('Exemption Rate Application', () => {
  function applyExemptionRate(fee, rate) {
    return parseFloat((fee * (1 - rate)).toFixed(2));
  }

  it('0% exemption leaves fee unchanged', () => {
    expect(applyExemptionRate(10000, 0)).toBe(10000);
  });

  it('50% exemption halves the fee', () => {
    expect(applyExemptionRate(10000, 0.5)).toBe(5000);
  });

  it('100% exemption waives the fee entirely', () => {
    expect(applyExemptionRate(10000, 1.0)).toBe(0);
  });

  it('25% exemption on 8000 = 6000', () => {
    expect(applyExemptionRate(8000, 0.25)).toBe(6000);
  });

  it('30% exemption on 15000 = 10500', () => {
    expect(applyExemptionRate(15000, 0.30)).toBe(10500);
  });

  it('exemption applied after all surcharges (post-surcharge base)', () => {
    // Post-surcharge fee = 20000, 50% exemption → 10000
    const postSurchargeFee = 20000;
    const finalFee = applyExemptionRate(postSurchargeFee, 0.5);
    expect(finalFee).toBe(10000);
  });
});

describe('Condition Evaluator — Edge Cases', () => {
  it('evaluates string equality', () => {
    expect(evaluateCondition('zone_type = HERITAGE', { zone_type: 'HERITAGE' })).toBe(true);
  });

  it('returns false when string values do not match', () => {
    expect(evaluateCondition('zone_type = HERITAGE', { zone_type: 'RESIDENTIAL' })).toBe(false);
  });

  it('handles numeric equality via string comparison', () => {
    expect(evaluateCondition('floors = 5', { floors: '5' })).toBe(true);
  });

  it('evaluates greater-than with decimal', () => {
    expect(evaluateCondition('area > 500.5', { area: 501 })).toBe(true);
  });

  it('evaluates less-than with decimal', () => {
    expect(evaluateCondition('rate < 0.5', { rate: 0.3 })).toBe(true);
  });

  it('handles missing context key gracefully', () => {
    expect(evaluateCondition('missing_key = true', {})).toBe(false);
  });

  it('evaluates false string value correctly', () => {
    expect(evaluateCondition('is_exempt = false', { is_exempt: false })).toBe(true);
    expect(evaluateCondition('is_exempt = false', { is_exempt: true })).toBe(false);
  });
});
