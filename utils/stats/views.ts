/**
 * Turns hourly usage records into what each screen shows: the popup's Home
 * and Analytics pages and the full-page dashboard. Pure functions of the
 * records and the current time, so they are easy to test.
 *
 * Two kinds of time: interaction time (`ms`, the user was active) and idle
 * time (`idleMs`, the site was in front but the user was idle). "Total time"
 * is both together. Charts, rankings and limits use interaction time unless a
 * field says it is a total.
 *
 * Comparisons with an earlier period use the same elapsed span of that
 * period ("today so far vs. yesterday by this time"), so a period that has
 * just started is not compared with a whole one.
 */
import { addDays, currentStatsDate, localHour } from '../tracking/local-time';
import {
  MONTH_NAMES,
  daysBetween,
  formatDaySpan,
  periodOf,
  pointCount,
  pointIndex,
  pointLabels,
  pointUnit,
  rangeOptions,
  shiftPeriod,
  trendLabel,
  type Period,
  type PointUnit,
  type RangeKey,
} from './periods';

/** An hourly usage record with the stats day it counts toward. */
export interface StatRecord {
  statsDate: string;
  date: string;
  hour: number;
  domain: string;
  /** Interaction (active) time. */
  ms: number;
  /** Idle time. */
  idleMs: number;
  visits: number;
}

/** The current moment, in stats-day terms. */
export interface Clock {
  /** Current stats day. */
  today: string;
  /** Current local hour, 0–23. */
  hour: number;
  /** How far into the current hour it is, 0–1. */
  hourFraction: number;
  resetHour: number;
}

export function clockAt(now: number, resetHour: number): Clock {
  const d = new Date(now);
  return {
    today: currentStatsDate(now, resetHour),
    hour: localHour(now),
    hourFraction: (d.getMinutes() * 60 + d.getSeconds()) / 3600,
    resetHour,
  };
}

const minutes = (ms: number) => ms / 60_000;
/** Interaction plus idle time of a record, in minutes. */
const totalMinutesOf = (r: StatRecord) => (r.ms + r.idleMs) / 60_000;

export function inPeriod(r: StatRecord, p: Period): boolean {
  return r.statsDate >= p.from && r.statsDate <= p.to;
}

export interface DomainTotal {
  name: string;
  /** Interaction time. */
  minutes: number;
  /** Interaction plus idle time. */
  totalMinutes: number;
  visits: number;
}

/** Time and visits per domain, most interaction time first. */
export function totalsByDomain(records: StatRecord[]): DomainTotal[] {
  const byDomain = new Map<string, DomainTotal>();
  for (const r of records) {
    const t = byDomain.get(r.domain) ?? { name: r.domain, minutes: 0, totalMinutes: 0, visits: 0 };
    t.minutes += minutes(r.ms);
    t.totalMinutes += totalMinutesOf(r);
    t.visits += r.visits;
    byDomain.set(r.domain, t);
  }
  return [...byDomain.values()].sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
}

function topByTime(records: StatRecord[], n: number): { name: string; minutes: number }[] {
  return totalsByDomain(records)
    .filter((t) => t.minutes > 0)
    .slice(0, n)
    .map(({ name, minutes }) => ({ name, minutes }));
}

function topByVisits(records: StatRecord[], n: number): { name: string; visits: number }[] {
  return totalsByDomain(records)
    .filter((t) => t.visits > 0)
    .sort((a, b) => b.visits - a.visits || a.name.localeCompare(b.name))
    .slice(0, n)
    .map(({ name, visits }) => ({ name, visits }));
}

/** Minutes per chart point over a whole period. */
export function series(range: RangeKey, period: Period, records: StatRecord[], resetHour: number): number[] {
  const out = new Array<number>(pointCount(range, period)).fill(0);
  for (const r of records) {
    if (!inPeriod(r, period)) continue;
    const i = pointIndex(range, period, r, resetHour);
    if (i >= 0 && i < out.length) out[i] = (out[i] ?? 0) + minutes(r.ms);
  }
  return out;
}

/** Index of the chart point the clock is in, within the current period of `range`. */
export function elapsedIndex(range: RangeKey, period: Period, clock: Clock): number {
  return pointIndex(range, period, { statsDate: clock.today, hour: clock.hour }, clock.resetHour);
}

/** How much of the clock's current point has elapsed, 0–1. */
function elapsedFraction(range: RangeKey, clock: Clock): number {
  if (range === 'today') return clock.hourFraction;
  const dayFraction = (((clock.hour - clock.resetHour + 24) % 24) + clock.hourFraction) / 24;
  if (range !== 'year') return dayFraction;
  const month = periodOf('month', clock.today);
  return (daysBetween(month.from, clock.today) + dayFraction) / (daysBetween(month.from, month.to) + 1);
}

export function percentChange(current: number, previous: number): number | null {
  return previous > 0 ? ((current - previous) / previous) * 100 : null;
}

// Home ---------------------------------------------------------------------

export interface HomeData {
  totalMinutes: number;
  /** 24 values, minutes per hour of the day, index 0 = 12 AM. */
  hourlyMinutes: number[];
  /** Percent change against yesterday by this time, or null when yesterday had no browsing by then. */
  changeVsYesterday: number | null;
  /** Top three websites today. */
  topSites: { name: string; minutes: number }[];
  /** Minutes per domain today, for the Attention Guard summary. */
  minutesByDomain: Map<string, number>;
}

/** Records the Home page needs: yesterday and today. */
export function homeSpan(clock: Clock): Period {
  return { from: addDays(clock.today, -1), to: clock.today };
}

export function buildHomeData(records: StatRecord[], clock: Clock): HomeData {
  const today = records.filter((r) => r.statsDate === clock.today);
  const hourlyMinutes = new Array<number>(24).fill(0);
  for (const r of today) hourlyMinutes[r.hour] = (hourlyMinutes[r.hour] ?? 0) + minutes(r.ms);
  const totalMinutes = today.reduce((sum, r) => sum + minutes(r.ms), 0);

  // Yesterday up to the same point of the day: whole earlier hours plus the elapsed part of this one.
  const yesterday = addDays(clock.today, -1);
  const day: Period = { from: clock.today, to: clock.today };
  const nowIndex = elapsedIndex('today', day, clock);
  let yesterdaySoFar = 0;
  for (const r of records) {
    if (r.statsDate !== yesterday) continue;
    const i = pointIndex('today', day, r, clock.resetHour);
    const weight = i < nowIndex ? 1 : i === nowIndex ? clock.hourFraction : 0;
    yesterdaySoFar += minutes(r.ms) * weight;
  }

  const minutesByDomain = new Map(totalsByDomain(today).map((t) => [t.name, t.minutes]));
  return {
    totalMinutes,
    hourlyMinutes,
    changeVsYesterday: percentChange(totalMinutes, yesterdaySoFar),
    topSites: topByTime(today, 3),
    minutesByDomain,
  };
}

// Popup analytics ----------------------------------------------------------

const TREND_PERIODS = 4;

export interface AnalyticsData {
  rangeLabel: string;
  trendTitle: string;
  trendSubtitle: string;
  /** Top four websites by time in the current period. */
  topSites: { name: string; minutes: number }[];
  /**
   * Interaction time (`minutes`) and total time including idle (`totalMinutes`)
   * for the last four periods, oldest first; the last one is the current period so far.
   */
  trend: { label: string; minutes: number; totalMinutes: number }[];
  /** Top six websites by visits in the current period. */
  mostVisited: { name: string; visits: number }[];
}

const trendNames: Record<RangeKey, { title: string; unit: string }> = {
  today: { title: 'Daily browsing time', unit: 'days' },
  week: { title: 'Weekly browsing time', unit: 'weeks' },
  month: { title: 'Monthly browsing time', unit: 'months' },
  year: { title: 'Yearly browsing time', unit: 'years' },
};

/** Records the Analytics page needs: the current period and the three before it. */
export function analyticsSpan(range: RangeKey, clock: Clock): Period {
  const current = periodOf(range, clock.today);
  return { from: shiftPeriod(range, current, 1 - TREND_PERIODS).from, to: current.to };
}

export function buildAnalyticsData(range: RangeKey, records: StatRecord[], clock: Clock): AnalyticsData {
  const current = periodOf(range, clock.today);
  const inCurrent = records.filter((r) => inPeriod(r, current));
  const trend = Array.from({ length: TREND_PERIODS }, (_, i) => {
    const period = shiftPeriod(range, current, i + 1 - TREND_PERIODS);
    const inTrendPeriod = records.filter((r) => inPeriod(r, period));
    return {
      label: trendLabel(range, period),
      minutes: inTrendPeriod.reduce((sum, r) => sum + minutes(r.ms), 0),
      totalMinutes: inTrendPeriod.reduce((sum, r) => sum + totalMinutesOf(r), 0),
    };
  });
  return {
    rangeLabel: rangeOptions.find((o) => o.value === range)?.label ?? '',
    trendTitle: trendNames[range].title,
    trendSubtitle: `Last ${TREND_PERIODS} ${trendNames[range].unit}`,
    topSites: topByTime(inCurrent, 4),
    trend,
    mostVisited: topByVisits(inCurrent, 6),
  };
}

// Full-page dashboard ------------------------------------------------------

export interface ActivityPoint {
  /** Short axis label, such as "21 Nov" or "3 PM". */
  label: string;
  /** Long label for the tooltip, such as "21 November". */
  longLabel: string;
  minutes: number;
}

export interface DashboardData {
  /** Lowercase range name used in sentences, such as "this month". */
  rangeLabel: string;
  /** The period compared against, such as "last month". */
  previousLabel: string;
  /** "Daily interaction time · 1–30 November". */
  activitySubtitle: string;
  /** Unit of one activity point, used by the average card. */
  pointUnit: PointUnit;
  /** Interaction time per point in the current period, up to now. */
  activity: ActivityPoint[];
  /** Interaction time per point over the same span of the previous period, aligned by index. */
  previousActivity: number[];
  /**
   * Previous period's time up to the same moment: its last point is counted
   * only as far as the current point has elapsed.
   */
  previousComparableMinutes: number;
  /** Point to highlight when the chart first appears: the current one. */
  highlightIndex: number;
  /** Idle time in the current period so far, in minutes. */
  idleMinutes: number;
  /** Time on the top four websites, in minutes. */
  topSites: { name: string; minutes: number }[];
  /** Visit counts for the top six websites. */
  mostVisited: { name: string; visits: number }[];
}

export const previousLabels: Record<RangeKey, string> = {
  today: 'yesterday',
  week: 'last week',
  month: 'last month',
  year: 'last year',
};

/** Records the dashboard needs: the current period and the one before it. */
export function dashboardSpan(range: RangeKey, clock: Clock): Period {
  const current = periodOf(range, clock.today);
  return { from: shiftPeriod(range, current, -1).from, to: current.to };
}

function activitySubtitle(range: RangeKey, current: Period, clock: Clock): string {
  if (range === 'today') return 'Hourly interaction time · Today';
  if (range === 'year') {
    const year = current.from.slice(0, 4);
    const lastMonth = Number(clock.today.slice(5, 7));
    const span = lastMonth === 1 ? MONTH_NAMES[0] : `${MONTH_NAMES[0]}–${MONTH_NAMES[lastMonth - 1]}`;
    return `Monthly interaction time · ${span} ${year}`;
  }
  return `Daily interaction time · ${formatDaySpan(current.from, clock.today)}`;
}

export function buildDashboardData(range: RangeKey, records: StatRecord[], clock: Clock): DashboardData {
  const current = periodOf(range, clock.today);
  const previous = shiftPeriod(range, current, -1);
  const count = elapsedIndex(range, current, clock) + 1;
  const now = series(range, current, records, clock.resetHour).slice(0, count);
  const before = series(range, previous, records, clock.resetHour);
  const inCurrent = records.filter((r) => inPeriod(r, current));
  const previousActivity = now.map((_, i) => before[i] ?? 0);
  const previousComparableMinutes = previousActivity.reduce(
    (sum, m, i) => sum + (i === count - 1 ? m * elapsedFraction(range, clock) : m),
    0,
  );
  return {
    rangeLabel: (rangeOptions.find((o) => o.value === range)?.label ?? '').toLowerCase(),
    previousLabel: previousLabels[range],
    activitySubtitle: activitySubtitle(range, current, clock),
    pointUnit: pointUnit(range),
    activity: now.map((m, i) => ({ ...pointLabels(range, current, i, clock.resetHour), minutes: m })),
    previousActivity,
    previousComparableMinutes,
    highlightIndex: count - 1,
    idleMinutes: inCurrent.reduce((sum, r) => sum + minutes(r.idleMs), 0),
    topSites: topByTime(inCurrent, 4),
    mostVisited: topByVisits(inCurrent, 6),
  };
}

export interface DashboardSummary {
  /** Interaction time. */
  totalMinutes: number;
  /** Interaction plus idle time. */
  totalWithIdleMinutes: number;
  /** The previous period up to the same moment. */
  previousTotalMinutes: number;
  /** Percent change against the previous period, or null when it had no data. */
  changePercent: number | null;
  /** Interaction time per active point (day, hour or month with any browsing). */
  averageMinutes: number;
  activePoints: number;
  totalVisits: number;
  topVisited: { name: string; visits: number } | null;
}

/** Derives the summary cards from a range's data. */
export function summarize(data: DashboardData): DashboardSummary {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const totalMinutes = sum(data.activity.map((p) => p.minutes));
  const previousTotalMinutes = data.previousComparableMinutes;
  const activePoints = data.activity.filter((p) => p.minutes > 0).length;
  const topVisited = data.mostVisited.reduce<DashboardSummary['topVisited']>(
    (best, s) => (best == null || s.visits > best.visits ? s : best),
    null,
  );
  return {
    totalMinutes,
    totalWithIdleMinutes: totalMinutes + data.idleMinutes,
    previousTotalMinutes,
    changePercent: percentChange(totalMinutes, previousTotalMinutes),
    averageMinutes: activePoints > 0 ? totalMinutes / activePoints : 0,
    activePoints,
    totalVisits: sum(data.mostVisited.map((s) => s.visits)),
    topVisited,
  };
}
