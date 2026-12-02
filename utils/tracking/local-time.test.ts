import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentStatsDate,
  localDateKey,
  localHour,
  nextLocalHourStart,
  splitByLocalHour,
  statsDate,
} from './local-time';
import { useTimezone } from './test-timezone';

const MIN = 60_000;
const at = (iso: string) => Date.parse(iso);

describe('local-time in New York', () => {
  useTimezone('America/New_York');

  it('keys a timestamp by local date and hour', () => {
    const t = at('2026-12-03T03:15:00Z'); // 10:15 PM on Dec 2 in New York
    expect(localDateKey(t)).toBe('2026-12-02');
    expect(localHour(t)).toBe(22);
  });

  it('splits an interval at hour boundaries and midnight', () => {
    expect(splitByLocalHour(at('2026-12-02T23:30:00-05:00'), at('2026-12-03T00:15:00-05:00'))).toEqual([
      { date: '2026-12-02', hour: 23, ms: 30 * MIN },
      { date: '2026-12-03', hour: 0, ms: 15 * MIN },
    ]);
    expect(splitByLocalHour(at('2026-12-02T10:05:00-05:00'), at('2026-12-02T10:55:00-05:00'))).toEqual([
      { date: '2026-12-02', hour: 10, ms: 50 * MIN },
    ]);
    expect(splitByLocalHour(1000, 1000)).toEqual([]);
  });

  it('skips the missing hour when clocks spring forward', () => {
    // 2026-03-08: 2:00 AM EST jumps to 3:00 AM EDT. One real hour of browsing.
    const pieces = splitByLocalHour(at('2026-03-08T01:30:00-05:00'), at('2026-03-08T03:30:00-04:00'));
    expect(pieces).toEqual([
      { date: '2026-03-08', hour: 1, ms: 30 * MIN },
      { date: '2026-03-08', hour: 3, ms: 30 * MIN },
    ]);
    expect(nextLocalHourStart(at('2026-03-08T01:30:00-05:00'))).toBe(at('2026-03-08T03:00:00-04:00'));
  });

  it('gives the repeated hour both real hours when clocks fall back', () => {
    // 2026-11-01: 2:00 AM EDT goes back to 1:00 AM EST, so 1 AM happens twice.
    const pieces = splitByLocalHour(at('2026-11-01T00:30:00-04:00'), at('2026-11-01T01:30:00-05:00'));
    expect(pieces).toEqual([
      { date: '2026-11-01', hour: 0, ms: 30 * MIN },
      { date: '2026-11-01', hour: 1, ms: 90 * MIN },
    ]);
    const total = pieces.reduce((sum, p) => sum + p.ms, 0);
    expect(total).toBe(120 * MIN);
  });

  it('moves early hours to the previous day with a custom reset hour', () => {
    expect(statsDate('2026-12-03', 2, 4)).toBe('2026-12-02');
    expect(statsDate('2026-12-03', 4, 4)).toBe('2026-12-03');
    expect(statsDate('2026-12-03', 0, 0)).toBe('2026-12-03');
    expect(currentStatsDate(at('2026-12-03T03:59:00-05:00'), 4)).toBe('2026-12-02');
    expect(currentStatsDate(at('2026-12-03T04:00:00-05:00'), 4)).toBe('2026-12-03');
    expect(currentStatsDate(at('2026-12-03T00:00:00-05:00'), 0)).toBe('2026-12-03');
  });

  it('adds days across months, years and DST changes', () => {
    expect(addDays('2026-03-07', 1)).toBe('2026-03-08');
    expect(addDays('2026-03-08', 1)).toBe('2026-03-09');
    expect(addDays('2026-11-01', -1)).toBe('2026-10-31');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
});

describe('local-time in a half-hour offset zone', () => {
  useTimezone('Asia/Kolkata');

  it('splits at local hour boundaries, not UTC ones', () => {
    // 10:00Z–11:00Z is 3:30 PM–4:30 PM in India.
    expect(splitByLocalHour(at('2026-12-02T10:00:00Z'), at('2026-12-02T11:00:00Z'))).toEqual([
      { date: '2026-12-02', hour: 15, ms: 30 * MIN },
      { date: '2026-12-02', hour: 16, ms: 30 * MIN },
    ]);
  });
});
