import { describe, expect, it } from 'vitest';
import {
  analyticsSpan,
  buildAnalyticsData,
  buildDashboardData,
  buildHomeData,
  dashboardSpan,
  homeSpan,
  summarize,
  totalsByDomain,
  type Clock,
  type DashboardData,
  type StatRecord,
} from './views';

const rec = (statsDate: string, hour: number, domain: string, minutes: number, visits = 0, idleMinutes = 0): StatRecord => ({
  statsDate,
  date: statsDate,
  hour,
  domain,
  ms: minutes * 60_000,
  idleMs: idleMinutes * 60_000,
  visits,
});

const clock = (today: string, hour: number, hourFraction = 0): Clock => ({ today, hour, hourFraction, resetHour: 0 });

describe('totalsByDomain', () => {
  it('sums time and visits per domain, most interaction time first, with totals including idle time', () => {
    expect(
      totalsByDomain([
        rec('2026-12-02', 1, 'a.com', 5, 1, 4),
        rec('2026-12-02', 2, 'b.com', 9, 0, 20),
        rec('2026-12-01', 3, 'a.com', 6, 2),
      ]),
    ).toEqual([
      { name: 'a.com', minutes: 11, totalMinutes: 15, visits: 3 },
      { name: 'b.com', minutes: 9, totalMinutes: 29, visits: 0 },
    ]);
  });
});

describe('buildHomeData', () => {
  const now = clock('2026-12-02', 10, 0.5);

  it('shows today by hour with the top three sites', () => {
    const data = buildHomeData(
      [
        rec('2026-12-02', 9, 'youtube.com', 20, 1),
        rec('2026-12-02', 10, 'youtube.com', 10),
        rec('2026-12-02', 10, 'github.com', 8, 1),
        rec('2026-12-02', 3, 'reddit.com', 5, 1),
        rec('2026-12-02', 4, 'news.com', 2, 1),
      ],
      now,
    );
    expect(data.totalMinutes).toBe(45);
    expect(data.hourlyMinutes).toHaveLength(24);
    expect(data.hourlyMinutes[9]).toBe(20);
    expect(data.hourlyMinutes[10]).toBe(18);
    expect(data.topSites).toEqual([
      { name: 'youtube.com', minutes: 30 },
      { name: 'github.com', minutes: 8 },
      { name: 'reddit.com', minutes: 5 },
    ]);
    expect(data.minutesByDomain.get('news.com')).toBe(2);
  });

  it('compares with yesterday up to the same time of day', () => {
    const data = buildHomeData(
      [
        rec('2026-12-01', 9, 'a.com', 60),
        rec('2026-12-01', 10, 'a.com', 60), // half of this hour has passed today
        rec('2026-12-01', 15, 'a.com', 100), // later in the day: not counted
        rec('2026-12-02', 9, 'a.com', 45),
      ],
      now,
    );
    expect(data.changeVsYesterday).toBe(-50); // 45 vs 90
  });

  it('has no comparison or sites when there is no data', () => {
    const data = buildHomeData([], now);
    expect(data.totalMinutes).toBe(0);
    expect(data.changeVsYesterday).toBeNull();
    expect(data.topSites).toEqual([]);
    expect(homeSpan(now)).toEqual({ from: '2026-12-01', to: '2026-12-02' });
  });
});

describe('buildAnalyticsData', () => {
  it('summarizes the current period and a four-period trend', () => {
    const now = clock('2026-12-02', 10);
    expect(analyticsSpan('month', now)).toEqual({ from: '2026-09-01', to: '2026-12-31' });

    const records = [
      rec('2026-08-31', 10, 'old.com', 999), // outside the trend
      rec('2026-09-10', 10, 'a.com', 60),
      rec('2026-10-10', 10, 'a.com', 120),
      rec('2026-11-30', 23, 'a.com', 30),
      rec('2026-12-01', 10, 'a.com', 50, 2),
      rec('2026-12-02', 9, 'b.com', 40, 5),
      rec('2026-12-02', 9, 'c.com', 30, 1),
      rec('2026-12-02', 9, 'd.com', 20),
      rec('2026-12-02', 9, 'e.com', 10, 1),
      // Idle time counts toward the total line only.
      rec('2026-12-02', 10, 'b.com', 0, 0, 25),
    ];
    const data = buildAnalyticsData('month', records, now);
    expect(data.rangeLabel).toBe('This month');
    expect(data.trendTitle).toBe('Monthly browsing time');
    expect(data.trendSubtitle).toBe('Last 4 months');
    expect(data.trend).toEqual([
      { label: 'Sep', minutes: 60, totalMinutes: 60 },
      { label: 'Oct', minutes: 120, totalMinutes: 120 },
      { label: 'Nov', minutes: 30, totalMinutes: 30 },
      { label: 'Dec', minutes: 150, totalMinutes: 175 },
    ]);
    expect(data.topSites.map((s) => s.name)).toEqual(['a.com', 'b.com', 'c.com', 'd.com']);
    // Sites with no visits are left out of the visit ranking.
    expect(data.mostVisited).toEqual([
      { name: 'b.com', visits: 5 },
      { name: 'a.com', visits: 2 },
      { name: 'c.com', visits: 1 },
      { name: 'e.com', visits: 1 },
    ]);
  });

  it('labels daily and weekly trends', () => {
    const now = clock('2026-12-02', 10);
    expect(buildAnalyticsData('today', [], now).trend.map((p) => p.label)).toEqual(['Sun', 'Mon', 'Tue', 'Wed']);
    expect(buildAnalyticsData('week', [], now).trend.map((p) => p.label)).toEqual(['Nov 9', 'Nov 16', 'Nov 23', 'Nov 30']);
  });
});

describe('buildDashboardData', () => {
  it('compares this month so far with the same days last month', () => {
    const now = clock('2026-12-02', 10);
    expect(dashboardSpan('month', now)).toEqual({ from: '2026-11-01', to: '2026-12-31' });
    const data = buildDashboardData(
      'month',
      [
        rec('2026-11-01', 10, 'a.com', 100),
        rec('2026-11-02', 10, 'a.com', 50),
        rec('2026-11-20', 10, 'a.com', 500), // later than today's date: not compared
        rec('2026-12-01', 10, 'a.com', 60, 1),
        rec('2026-12-02', 9, 'b.com', 30, 3),
      ],
      now,
    );
    expect(data.rangeLabel).toBe('this month');
    expect(data.previousLabel).toBe('last month');
    expect(data.activitySubtitle).toBe('Daily interaction time · 1–2 December');
    expect(data.pointUnit).toBe('day');
    expect(data.activity).toEqual([
      { label: '1 Dec', longLabel: '1 December', minutes: 60 },
      { label: '2 Dec', longLabel: '2 December', minutes: 30 },
    ]);
    expect(data.previousActivity).toEqual([100, 50]);
    expect(data.highlightIndex).toBe(1);
    expect(data.topSites).toEqual([
      { name: 'a.com', minutes: 60 },
      { name: 'b.com', minutes: 30 },
    ]);
    expect(data.mostVisited).toEqual([
      { name: 'b.com', visits: 3 },
      { name: 'a.com', visits: 1 },
    ]);
    // Nov 2 counts only up to 10 AM, as far as Dec 2 has got.
    expect(data.previousComparableMinutes).toBeCloseTo(100 + (50 * 10) / 24);
    const summary = summarize(data);
    expect(summary.totalMinutes).toBe(90);
    expect(summary.previousTotalMinutes).toBeCloseTo(120.83, 2);
  });

  it('shows today hour by hour up to now', () => {
    const data = buildDashboardData(
      'today',
      [rec('2026-12-01', 3, 'a.com', 10), rec('2026-12-01', 20, 'a.com', 99), rec('2026-12-02', 3, 'a.com', 15)],
      clock('2026-12-02', 10),
    );
    expect(data.activity).toHaveLength(11);
    expect(data.activity[3]).toEqual({ label: '3 AM', longLabel: '3 AM', minutes: 15 });
    expect(data.previousActivity[3]).toBe(10);
    expect(data.previousActivity).toHaveLength(11);
    expect(data.activitySubtitle).toBe('Hourly interaction time · Today');
    expect(data.highlightIndex).toBe(10);
  });

  it('compares today with yesterday by this time, like the Home page', () => {
    const records = [
      rec('2026-12-01', 9, 'a.com', 60),
      rec('2026-12-01', 10, 'a.com', 60),
      rec('2026-12-01', 15, 'a.com', 100),
      rec('2026-12-02', 9, 'a.com', 45),
    ];
    const now = clock('2026-12-02', 10, 0.5);
    expect(summarize(buildDashboardData('today', records, now)).changePercent).toBe(-50);
    expect(buildHomeData(records, now).changeVsYesterday).toBe(-50);
  });

  it('pads a shorter previous month with zeros', () => {
    const data = buildDashboardData('month', [], clock('2026-03-31', 12));
    expect(data.activity).toHaveLength(31);
    expect(data.previousActivity.slice(27)).toEqual([0, 0, 0, 0]);
  });

  it('shows the year month by month', () => {
    const data = buildDashboardData('year', [rec('2026-02-10', 1, 'a.com', 30)], clock('2026-12-02', 1));
    expect(data.activity).toHaveLength(12);
    expect(data.activity[1]).toEqual({ label: 'Feb', longLabel: 'February 2026', minutes: 30 });
    expect(data.activitySubtitle).toBe('Monthly interaction time · January–December 2026');
    expect(buildDashboardData('year', [], clock('2026-01-05', 1)).activitySubtitle).toBe(
      'Monthly interaction time · January 2026',
    );
  });
});

describe('summarize', () => {
  it('averages over active points only and handles an empty previous period', () => {
    const data: DashboardData = {
      rangeLabel: 'today',
      previousLabel: 'yesterday',
      activitySubtitle: '',
      pointUnit: 'hour',
      activity: [
        { label: 'a', longLabel: 'a', minutes: 0 },
        { label: 'b', longLabel: 'b', minutes: 30 },
        { label: 'c', longLabel: 'c', minutes: 90 },
      ],
      previousActivity: [0, 0, 0],
      previousComparableMinutes: 0,
      highlightIndex: 2,
      idleMinutes: 30,
      topSites: [],
      mostVisited: [],
    };
    const s = summarize(data);
    expect(s.averageMinutes).toBe(60);
    expect(s.totalMinutes).toBe(120);
    expect(s.totalWithIdleMinutes).toBe(150);
    expect(s.activePoints).toBe(2);
    expect(s.changePercent).toBeNull();
    expect(s.topVisited).toBeNull();
    expect(s.totalVisits).toBe(0);
  });
});
