import { describe, expect, it } from 'vitest';
import { dashboardData, summarize, type DashboardData } from './dashboard-data';
import { durationAxisRange, formatDuration, formatPercentDelta } from './format';

describe('summarize', () => {
  it('matches the design numbers for this month', () => {
    const s = summarize(dashboardData.month);
    expect(s.totalMinutes).toBe(110 * 60);
    expect(s.previousTotalMinutes).toBe(127 * 60);
    expect(formatPercentDelta(s.changePercent!)).toBe('↓ 13.4%');
    expect(formatDuration(s.averageMinutes)).toBe('3h 40m');
    expect(s.activePoints).toBe(30);
    expect(s.totalVisits).toBe(958);
    expect(s.topVisited).toEqual({ name: 'YouTube', visits: 248 });
  });

  it('highlights 21 November at 5h 26m', () => {
    const { activity, highlightIndex } = dashboardData.month;
    expect(activity[highlightIndex]?.longLabel).toBe('21 November');
    expect(formatDuration(activity[highlightIndex]!.minutes)).toBe('5h 26m');
  });

  it('averages over active points only and handles an empty previous period', () => {
    const data: DashboardData = {
      ...dashboardData.today,
      activity: [
        { label: 'a', longLabel: 'a', minutes: 0 },
        { label: 'b', longLabel: 'b', minutes: 30 },
        { label: 'c', longLabel: 'c', minutes: 90 },
      ],
      previousActivity: [0, 0, 0],
      mostVisited: [],
    };
    const s = summarize(data);
    expect(s.averageMinutes).toBe(60);
    expect(s.activePoints).toBe(2);
    expect(s.changePercent).toBeNull();
    expect(s.topVisited).toBeNull();
    expect(s.totalVisits).toBe(0);
  });

  it('keeps every range aligned with its previous period', () => {
    for (const data of Object.values(dashboardData)) {
      expect(data.previousActivity).toHaveLength(data.activity.length);
      expect(data.highlightIndex).toBeLessThan(data.activity.length);
    }
  });
});

describe('durationAxisRange', () => {
  it('uses four round steps from zero', () => {
    expect(durationAxisRange(326)).toEqual({ max: 480, step: 120 });
    expect(durationAxisRange(25)).toEqual({ max: 40, step: 10 });
    expect(durationAxisRange(7620)).toEqual({ max: 12000, step: 3000 });
    expect(durationAxisRange(240)).toEqual({ max: 240, step: 60 });
  });
});

describe('formatPercentDelta', () => {
  it('shows direction and one decimal', () => {
    expect(formatPercentDelta(-13.386)).toBe('↓ 13.4%');
    expect(formatPercentDelta(5)).toBe('↑ 5%');
    expect(formatPercentDelta(0.01)).toBe('0%');
  });
});
