import { describe, expect, it } from 'vitest';
import { buildGraphData } from './graph';
import type { Clock, StatRecord } from './views';

const rec = (date: string, hour: number, domain: string, minutes: number, visits = 0, idleMinutes = 0): StatRecord => ({
  statsDate: date,
  date,
  hour,
  domain,
  ms: minutes * 60_000,
  idleMs: idleMinutes * 60_000,
  visits,
});
const clock: Clock = { today: '2026-12-09', hour: 12, hourFraction: 0, resetHour: 0 };

describe('buildGraphData', () => {
  // December 2026: the 2nd and 9th are Wednesdays.
  const records = [
    rec('2026-12-02', 20, 'a.com', 60, 4),
    rec('2026-12-09', 21, 'a.com', 30, 2),
    rec('2026-12-05', 9, 'b.com', 10, 1, 5),
    // Only idle time: listed by total time, after the sites with interaction time.
    rec('2026-12-06', 9, 'c.com', 0, 0, 7),
    rec('2026-11-03', 10, 'a.com', 45, 1),
    rec('2026-11-20', 10, 'b.com', 99, 1),
  ];
  const data = buildGraphData('month', records, clock);

  it('averages the heatmap per weekday and two-hour slot', () => {
    // Wednesday row (index 2), 8–10 PM slot (index 10): 90 minutes over two Wednesdays.
    expect(data.heatmap[2]?.[10]).toBe(45);
    expect(data.busiest).toBe('Busiest: Wednesdays, 8–10 PM');
  });

  it('lists every site with session length and change against the same span last month', () => {
    expect(data.sites).toEqual([
      { name: 'a.com', minutes: 90, totalMinutes: 90, visits: 6, avgSessionMinutes: 15, changePercent: 100 },
      // b.com's November time was after the 9th, so there is nothing to compare.
      { name: 'b.com', minutes: 10, totalMinutes: 15, visits: 1, avgSessionMinutes: 10, changePercent: null },
      { name: 'c.com', minutes: 0, totalMinutes: 7, visits: 0, avgSessionMinutes: null, changePercent: null },
    ]);
  });

  it('builds per-point trends for the top sites up to today', () => {
    expect(data.periodName).toBe('December');
    expect(data.trends.map((t) => t.name)).toEqual(['a.com', 'b.com']);
    expect(data.trends[0]?.points).toHaveLength(9);
    expect(data.trends[0]?.points[1]).toBe(60);
  });
});
