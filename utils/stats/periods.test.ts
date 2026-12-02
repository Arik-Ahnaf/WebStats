import { describe, expect, it } from 'vitest';
import {
  daysBetween,
  formatDaySpan,
  periodOf,
  pointCount,
  pointIndex,
  pointLabels,
  shiftPeriod,
  trendLabel,
  weekday,
} from './periods';

describe('periods', () => {
  it('finds the period containing a day, with Monday-start weeks', () => {
    expect(periodOf('today', '2026-12-02')).toEqual({ from: '2026-12-02', to: '2026-12-02' });
    expect(weekday('2026-12-02')).toBe(3); // Wednesday
    expect(periodOf('week', '2026-12-02')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodOf('week', '2026-11-30')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodOf('week', '2026-12-06')).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(periodOf('month', '2026-02-14')).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(periodOf('month', '2028-02-14')).toEqual({ from: '2028-02-01', to: '2028-02-29' });
    expect(periodOf('year', '2026-12-02')).toEqual({ from: '2026-01-01', to: '2026-12-31' });
  });

  it('steps to earlier periods across month and year ends', () => {
    expect(shiftPeriod('today', periodOf('today', '2026-01-01'), -1)).toEqual({ from: '2025-12-31', to: '2025-12-31' });
    expect(shiftPeriod('week', periodOf('week', '2026-01-02'), -1)).toEqual({ from: '2025-12-22', to: '2025-12-28' });
    expect(shiftPeriod('month', periodOf('month', '2026-03-31'), -1)).toEqual({ from: '2026-02-01', to: '2026-02-28' });
    expect(shiftPeriod('month', periodOf('month', '2026-01-15'), -3)).toEqual({ from: '2025-10-01', to: '2025-10-31' });
    expect(shiftPeriod('year', periodOf('year', '2026-06-01'), -3)).toEqual({ from: '2023-01-01', to: '2023-12-31' });
  });

  it('counts days across DST changes as whole days', () => {
    expect(daysBetween('2026-03-07', '2026-03-09')).toBe(2);
    expect(daysBetween('2026-11-01', '2026-10-31')).toBe(-1);
  });

  it('maps hourly records to chart points', () => {
    const month = periodOf('month', '2026-12-02');
    expect(pointCount('month', month)).toBe(31);
    expect(pointIndex('month', month, { statsDate: '2026-12-02', hour: 9 }, 0)).toBe(1);
    expect(pointCount('today', month)).toBe(24);
    // With a 4 AM reset, the day's first point is 4 AM and 2 AM is the 23rd.
    expect(pointIndex('today', month, { statsDate: '2026-12-02', hour: 4 }, 4)).toBe(0);
    expect(pointIndex('today', month, { statsDate: '2026-12-02', hour: 2 }, 4)).toBe(22);
    expect(pointIndex('year', month, { statsDate: '2026-12-02', hour: 0 }, 0)).toBe(11);
  });

  it('labels points and spans', () => {
    const week = periodOf('week', '2026-12-02');
    expect(pointLabels('week', week, 2, 0)).toEqual({ label: 'Wed', longLabel: 'Wed, 2 December' });
    expect(pointLabels('month', periodOf('month', '2026-11-05'), 20, 0)).toEqual({
      label: '21 Nov',
      longLabel: '21 November',
    });
    expect(pointLabels('today', week, 0, 4)).toEqual({ label: '4 AM', longLabel: '4 AM' });
    expect(pointLabels('year', periodOf('year', '2026-05-05'), 9, 0)).toEqual({ label: 'Oct', longLabel: 'October 2026' });
    expect(formatDaySpan('2026-11-21', '2026-11-21')).toBe('21 November');
    expect(formatDaySpan('2026-12-01', '2026-12-02')).toBe('1–2 December');
    expect(formatDaySpan('2026-11-30', '2026-12-02')).toBe('30 November–2 December');
    expect(formatDaySpan('2025-12-29', '2026-01-02')).toBe('29 December 2025–2 January 2026');
    expect(trendLabel('today', periodOf('today', '2026-11-26'))).toBe('Thu');
    expect(trendLabel('week', periodOf('week', '2026-11-04'))).toBe('Nov 2');
    expect(trendLabel('month', periodOf('month', '2026-08-04'))).toBe('Aug');
    expect(trendLabel('year', periodOf('year', '2026-08-04'))).toBe('2026');
  });
});
