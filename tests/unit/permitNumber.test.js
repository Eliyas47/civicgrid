'use strict';

const { buildPermitNumber, padSequence } = require('../../src/utils/permitNumber');

describe('Permit Number Generator', () => {
  describe('padSequence', () => {
    it('pads single digit to 5 chars', () => {
      expect(padSequence(1)).toBe('00001');
    });

    it('pads 3-digit number', () => {
      expect(padSequence(347)).toBe('00347');
    });

    it('does not pad a 5-digit number', () => {
      expect(padSequence(99999)).toBe('99999');
    });
  });

  describe('buildPermitNumber', () => {
    it('builds correct permit number format', () => {
      const result = buildPermitNumber(2026, 'BC', 347);
      expect(result).toBe('PERM/2026/BC/00347');
    });

    it('uppercases type code', () => {
      const result = buildPermitNumber(2026, 'bc', 1);
      expect(result).toBe('PERM/2026/BC/00001');
    });

    it('throws when year is missing', () => {
      expect(() => buildPermitNumber(null, 'BC', 1)).toThrow();
    });

    it('throws when typeCode is missing', () => {
      expect(() => buildPermitNumber(2026, null, 1)).toThrow();
    });

    it('throws when sequence is missing', () => {
      expect(() => buildPermitNumber(2026, 'BC', null)).toThrow();
    });

    it('builds permit number for sequence 1', () => {
      expect(buildPermitNumber(2025, 'DEM', 1)).toBe('PERM/2025/DEM/00001');
    });
  });
});

// @staged 2026-04-10
