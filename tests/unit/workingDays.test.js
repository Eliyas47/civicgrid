'use strict';

const {
  isWorkingDay,
  workingDaysBetween,
  addWorkingDays,
  toISODate,
  DEFAULT_HOLIDAYS,
} = require('../../src/utils/workingDays');

describe('Working Days Utility', () => {
  describe('isWorkingDay', () => {
    it('returns true for a weekday (Monday)', () => {
      const monday = new Date('2026-06-01'); // Monday
      expect(isWorkingDay(monday)).toBe(true);
    });

    it('returns false for Saturday', () => {
      const saturday = new Date('2026-05-30');
      expect(isWorkingDay(saturday)).toBe(false);
    });

    it('returns false for Sunday', () => {
      const sunday = new Date('2026-05-31');
      expect(isWorkingDay(sunday)).toBe(false);
    });

    it('returns false for a configured public holiday', () => {
      const newYear = new Date('2026-01-01');
      expect(isWorkingDay(newYear, DEFAULT_HOLIDAYS)).toBe(false);
    });

    it('returns true for a weekday not in holiday set', () => {
      const regularDay = new Date('2026-03-10'); // Tuesday
      expect(isWorkingDay(regularDay, DEFAULT_HOLIDAYS)).toBe(true);
    });
  });

  describe('workingDaysBetween', () => {
    it('counts 5 working days in a standard Mon-Fri week', () => {
      const monday = new Date('2026-06-01');
      const saturday = new Date('2026-06-06');
      const count = workingDaysBetween(monday, saturday);
      expect(count).toBe(5);
    });

    it('returns 0 when start equals end', () => {
      const d = new Date('2026-06-01');
      expect(workingDaysBetween(d, d)).toBe(0);
    });

    it('returns 0 for a Saturday to Sunday range', () => {
      const sat = new Date('2026-05-30');
      const sun = new Date('2026-05-31');
      expect(workingDaysBetween(sat, sun)).toBe(0);
    });

    it('correctly skips holidays', () => {
      // New Year 2026-01-01 is a Thursday — should not be counted
      const dec31 = new Date('2025-12-31'); // Wednesday
      const jan2 = new Date('2026-01-02'); // Friday
      // Dec31 is working, Jan1 is holiday, Jan2 is not counted (end exclusive)
      const count = workingDaysBetween(dec31, jan2, DEFAULT_HOLIDAYS);
      expect(count).toBe(1); // only Dec 31
    });

    it('handles multi-week ranges', () => {
      const start = new Date('2026-06-01'); // Monday
      const end = new Date('2026-06-15'); // Monday (2 weeks later)
      // Mon 1, Tue 2, Wed 3, Thu 4, Fri 5 = 5 + Mon 8, Tue 9, Wed 10, Thu 11, Fri 12 = 5 → total 10
      const count = workingDaysBetween(start, end);
      expect(count).toBe(10);
    });
  });

  describe('addWorkingDays', () => {
    it('adds 3 working days to a Monday', () => {
      const monday = new Date('2026-06-01');
      const result = addWorkingDays(monday, 3);
      expect(toISODate(result)).toBe('2026-06-04'); // Thu
    });

    it('skips weekends when adding working days', () => {
      const friday = new Date('2026-06-05');
      const result = addWorkingDays(friday, 1);
      expect(toISODate(result)).toBe('2026-06-08'); // Monday
    });

    it('adds 5 working days across a weekend', () => {
      const monday = new Date('2026-06-01');
      const result = addWorkingDays(monday, 5);
      expect(toISODate(result)).toBe('2026-06-08'); // Next Monday
    });

    it('returns the same date when adding 0 working days', () => {
      const date = new Date('2026-06-01');
      const result = addWorkingDays(date, 0);
      expect(toISODate(result)).toBe('2026-06-01');
    });
  });

  describe('toISODate', () => {
    it('formats date to YYYY-MM-DD', () => {
      expect(toISODate(new Date('2026-03-05'))).toBe('2026-03-05');
    });

    it('pads single-digit month and day', () => {
      const d = new Date(2026, 0, 7); // Jan 7
      expect(toISODate(d)).toBe('2026-01-07');
    });
  });
});

// @staged 2025-06-20
