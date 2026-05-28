import { describe, it, expect, vi, afterEach } from 'vitest';
import { localToday, formatDueDate } from './date';

afterEach(() => vi.useRealTimers());

describe('localToday', () => {
  it('returns a YYYY-MM-DD string', () => {
    expect(localToday()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('uses local date components, not UTC', () => {
    vi.useFakeTimers();
    // A fixed UTC instant: 2026-05-28 04:00 UTC
    // In timezones behind UTC (e.g. UTC-5) the local date is still 2026-05-27
    vi.setSystemTime(new Date('2026-05-28T04:00:00.000Z'));

    const result = localToday();

    // Re-derive what the local date should be using the same approach
    const d = new Date();
    const expected = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');

    expect(result).toBe(expected);
  });

  it('formats single-digit months and days with leading zeros', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 0, 5)); // Jan 5 local
    expect(localToday()).toBe('2026-01-05');
  });

  it('handles year boundary correctly', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2025, 11, 31)); // Dec 31 local
    expect(localToday()).toBe('2025-12-31');
  });
});

describe('formatDueDate', () => {
  it('formats a date without timezone drift', () => {
    // Parse as local date — 2026-06-15 should display as June 15 regardless of TZ
    const result = formatDueDate('2026-06-15');
    expect(result).toMatch(/Jun/i);
    expect(result).toMatch(/15/);
    expect(result).toMatch(/2026/);
  });

  it('does not shift the day due to UTC offset', () => {
    // 2026-01-01 should never display as Dec 31 due to UTC conversion
    const result = formatDueDate('2026-01-01');
    expect(result).toMatch(/Jan/i);
    expect(result).toMatch(/1/);
    expect(result).not.toMatch(/Dec/i);
  });
});
