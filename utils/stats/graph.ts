/**
 * Data for the full-page Graph view: when the user browses (weekday × time
 * heatmap), how the top sites trend, and a table of every site with its
 * change against the same elapsed span of the previous period.
 */
import {
  MONTH_NAMES,
  daysBetween,
  hourLabel,
  periodOf,
  pointIndex,
  pointLabels,
  shiftPeriod,
  weekday,
  type Period,
  type RangeKey,
} from './periods';
import {
  elapsedIndex,
  inPeriod,
  percentChange,
  previousLabels,
  series,
  totalsByDomain,
  type Clock,
  type StatRecord,
} from './views';
import { addDays } from '../tracking/local-time';

/** Rows of the heatmap, Monday first. Values are `weekday()` numbers. */
export const HEATMAP_DAYS = [1, 2, 3, 4, 5, 6, 0] as const;
export const HEATMAP_DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
/** Hours per heatmap column: 12 columns of two hours. */
export const HEATMAP_SLOT_HOURS = 2;

export interface SiteRow {
  name: string;
  /** Interaction time. */
  minutes: number;
  /** Interaction plus idle time. */
  totalMinutes: number;
  visits: number;
  /** Average minutes per visit, or null with no visits. */
  avgSessionMinutes: number | null;
  /** Percent change against the previous period by this time, or null when it had none. */
  changePercent: number | null;
}

export interface GraphData {
  /** "November", "this week", "today", "2026". */
  periodName: string;
  /** "last month" and so on. */
  previousLabel: string;
  /** [row][column] average minutes per day for each weekday and two-hour slot. */
  heatmap: number[][];
  /** "Busiest: Wednesdays, 8–10 PM", or null with no data. */
  busiest: string | null;
  /** Point unit word for the trend subtitle: "Hourly", "Daily", "Monthly". */
  trendUnit: string;
  /** Labels for each trend point. */
  trendLabels: string[];
  /** Top four sites with minutes per point and their average per point. */
  trends: { name: string; points: number[]; average: number }[];
  /** Every site with time in the period. */
  sites: SiteRow[];
}

const PLURAL_DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];

function periodName(range: RangeKey, from: string): string {
  if (range === 'today') return 'Today';
  if (range === 'week') return 'This week';
  if (range === 'year') return from.slice(0, 4);
  return MONTH_NAMES[Number(from.slice(5, 7)) - 1] ?? '';
}

/** Records the Graph view needs: the current period and the one before it. */
export function graphSpan(range: RangeKey, clock: Clock): Period {
  const current = periodOf(range, clock.today);
  return { from: shiftPeriod(range, current, -1).from, to: current.to };
}

export function buildGraphData(range: RangeKey, records: StatRecord[], clock: Clock): GraphData {
  const current = periodOf(range, clock.today);
  const previous = shiftPeriod(range, current, -1);
  const inCurrent = records.filter((r) => inPeriod(r, current));
  const count = elapsedIndex(range, current, clock) + 1;

  // Heatmap: total minutes per weekday and slot, divided by how many of that
  // weekday have passed in the period so far.
  const totals = HEATMAP_DAYS.map(() => new Array<number>(24 / HEATMAP_SLOT_HOURS).fill(0));
  for (const r of inCurrent) {
    const row = HEATMAP_DAYS.indexOf(weekday(r.date) as (typeof HEATMAP_DAYS)[number]);
    const slot = Math.floor(r.hour / HEATMAP_SLOT_HOURS);
    const cells = totals[row];
    if (cells) cells[slot] = (cells[slot] ?? 0) + r.ms / 60_000;
  }
  const days = new Array<number>(7).fill(0);
  const elapsedDays = daysBetween(current.from, clock.today) + 1;
  for (let i = 0; i < elapsedDays; i++) {
    const d = weekday(addDays(current.from, i));
    days[d] = (days[d] ?? 0) + 1;
  }
  const heatmap = totals.map((cells, row) => cells.map((m) => m / Math.max(1, days[HEATMAP_DAYS[row] ?? 0] ?? 1)));

  let busiest: string | null = null;
  let best = 0;
  heatmap.forEach((cells, row) =>
    cells.forEach((m, slot) => {
      if (m > best) {
        best = m;
        const start = slot * HEATMAP_SLOT_HOURS;
        const span = `${hourLabel(start).replace(/ (AM|PM)$/, '')}–${hourLabel((start + HEATMAP_SLOT_HOURS) % 24)}`;
        const day = range === 'today' ? 'today' : PLURAL_DAYS[HEATMAP_DAYS[row] ?? 0];
        busiest = `Busiest: ${day}, ${span}`;
      }
    }),
  );

  // Trends: the top four sites by time, per chart point.
  const top = totalsByDomain(inCurrent).filter((t) => t.minutes > 0).slice(0, 4);
  const trends = top.map((t) => {
    const points = series(range, current, inCurrent.filter((r) => r.domain === t.name), clock.resetHour).slice(0, count);
    return { name: t.name, points, average: points.reduce((a, b) => a + b, 0) / Math.max(1, points.length) };
  });
  const trendLabels = Array.from({ length: count }, (_, i) => pointLabels(range, current, i, clock.resetHour).label);

  // Table: compare with the previous period's records up to the same point.
  const before = records.filter(
    (r) => inPeriod(r, previous) && pointIndex(range, previous, r, clock.resetHour) < count,
  );
  const beforeByDomain = new Map(totalsByDomain(before).map((t) => [t.name, t.minutes]));
  const sites = totalsByDomain(inCurrent)
    .filter((t) => t.totalMinutes > 0)
    .map((t) => ({
      ...t,
      avgSessionMinutes: t.visits > 0 ? t.minutes / t.visits : null,
      changePercent: percentChange(t.minutes, beforeByDomain.get(t.name) ?? 0),
    }));

  return {
    periodName: periodName(range, current.from),
    previousLabel: previousLabels[range],
    heatmap,
    busiest,
    trendUnit: range === 'today' ? 'Hourly' : range === 'year' ? 'Monthly' : 'Daily',
    trendLabels,
    trends,
    sites,
  };
}
