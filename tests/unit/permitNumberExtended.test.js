'use strict';

const { buildPermitNumber, padSequence } = require('../../src/utils/permitNumber');

describe('Permit Number — Extended Coverage', () => {
  describe('Format compliance', () => {
    it('format is PERM/{YEAR}/{TYPE}/{SEQ}', () => {
      const num = buildPermitNumber(2026, 'BC', 1);
      const parts = num.split('/');
      expect(parts).toHaveLength(4);
      expect(parts[0]).toBe('PERM');
      expect(parts[1]).toBe('2026');
      expect(parts[2]).toBe('BC');
      expect(parts[3]).toBe('00001');
    });

    it('type code is always uppercase', () => {
      expect(buildPermitNumber(2026, 'dem', 1)).toContain('/DEM/');
    });

    it('sequence is always 5 digits', () => {
      const num = buildPermitNumber(2026, 'BC', 1);
      const seq = num.split('/')[3];
      expect(seq).toHaveLength(5);
    });

    it('supports 4-character type codes', () => {
      expect(buildPermitNumber(2026, 'SIGN', 1)).toBe('PERM/2026/SIGN/00001');
    });

    it('supports sequence up to 99999', () => {
      const num = buildPermitNumber(2026, 'BC', 99999);
      expect(num.split('/')[3]).toBe('99999');
    });
  });

  describe('Year handling', () => {
    it('2025 year produces correct format', () => {
      expect(buildPermitNumber(2025, 'DEM', 100)).toBe('PERM/2025/DEM/00100');
    });

    it('2030 year produces correct format', () => {
      expect(buildPermitNumber(2030, 'COU', 1)).toBe('PERM/2030/COU/00001');
    });
  });

  describe('Sequence padding', () => {
    it('pads 1 to 00001', () => {
      expect(padSequence(1)).toBe('00001');
    });

    it('pads 10 to 00010', () => {
      expect(padSequence(10)).toBe('00010');
    });

    it('pads 100 to 00100', () => {
      expect(padSequence(100)).toBe('00100');
    });

    it('pads 1000 to 01000', () => {
      expect(padSequence(1000)).toBe('01000');
    });

    it('pads 10000 to 10000', () => {
      expect(padSequence(10000)).toBe('10000');
    });

    it('does not truncate 5-digit sequence', () => {
      expect(padSequence(99999)).toBe('99999');
    });
  });

  describe('Error cases', () => {
    it('throws on null year', () => {
      expect(() => buildPermitNumber(null, 'BC', 1)).toThrow();
    });

    it('throws on undefined typeCode', () => {
      expect(() => buildPermitNumber(2026, undefined, 1)).toThrow();
    });

    it('throws on null sequence', () => {
      expect(() => buildPermitNumber(2026, 'BC', null)).toThrow();
    });

    it('throws on undefined sequence', () => {
      expect(() => buildPermitNumber(2026, 'BC', undefined)).toThrow();
    });
  });

  describe('Regex pattern matching', () => {
    const PERMIT_PATTERN = /^PERM\/\d{4}\/[A-Z]+\/\d{5}$/;

    it('matches expected regex pattern', () => {
      expect(buildPermitNumber(2026, 'BC', 347)).toMatch(PERMIT_PATTERN);
    });

    it('all permit types match pattern', () => {
      ['BC', 'DEM', 'SIGN', 'COU'].forEach((code) => {
        expect(buildPermitNumber(2026, code, 1)).toMatch(PERMIT_PATTERN);
      });
    });
  });
});
