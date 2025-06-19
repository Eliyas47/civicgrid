'use strict';

/**
 * Holiday-aware working-day calculator.
 * Working days = calendar days excluding weekends (Sat/Sun) and configured public holidays.
 */

// Default public holidays (ISO date strings). In production these would be loaded from DB.
const DEFAULT_HOLIDAYS = new Set([
  '2025-01-01', // New Year's Day
  '2025-01-07', // Ethiopian Christmas (Genna)
  '2025-01-19', // Ethiopian Epiphany (Timkat)
  '2025-03-02', // Victory of Adwa
  '2025-04-18', // Good Friday
  '2025-04-20', // Easter Sunday
  '2025-05-01', // Labour Day
  '2025-05-05', // Patriots Victory Day
  '2025-05-28', // Derg Downfall Day
  '2025-09-11', // Ethiopian New Year (Enkutatash)
  '2025-09-27', // Meskel
  '2026-01-01',
  '2026-01-07',
  '2026-01-19',
  '2026-03-02',
  '2026-04-03', // Good Friday 2026
  '2026-04-05', // Easter Sunday 2026
  '2026-05-01',
  '2026-05-05',
  '2026-05-28',
  '2026-09-11',
  '2026-09-27',
]);

/**
 * Returns true if the given date is a working day.
 * @param {Date} date
 * @param {Set<string>} [holidays] - optional override set of YYYY-MM-DD strings
 * @returns {boolean}
 */
function isWorkingDay(date, holidays = DEFAULT_HOLIDAYS) {
  const day = date.getDay(); // 0=Sun, 6=Sat
  if (day === 0 || day === 6) {
    return false;
  }
  const iso = toISODate(date);
  return !holidays.has(iso);
}

/**
 * Calculates the number of working days between two dates (start inclusive, end exclusive).
 * @param {Date} startDate
 * @param {Date} endDate
 * @param {Set<string>} [holidays]
 * @returns {number}
 */
function workingDaysBetween(startDate, endDate, holidays = DEFAULT_HOLIDAYS) {
  let count = 0;
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(0, 0, 0, 0);

  while (current < end) {
    if (isWorkingDay(current, holidays)) {
      count++;
    }
    current.setDate(current.getDate() + 1);
  }
  return count;
}

/**
 * Adds N working days to a date, returning the resulting date.
 * @param {Date} startDate
 * @param {number} workingDays
 * @param {Set<string>} [holidays]
 * @returns {Date}
 */
function addWorkingDays(startDate, workingDays, holidays = DEFAULT_HOLIDAYS) {
  const result = new Date(startDate);
  let added = 0;
  while (added < workingDays) {
    result.setDate(result.getDate() + 1);
    if (isWorkingDay(result, holidays)) {
      added++;
    }
  }
  return result;
}

/**
 * Formats a Date to YYYY-MM-DD string.
 * @param {Date} date
 * @returns {string}
 */
function toISODate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

module.exports = {
  isWorkingDay,
  workingDaysBetween,
  addWorkingDays,
  toISODate,
  DEFAULT_HOLIDAYS,
};

// @staged 2025-06-19
