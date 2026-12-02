/**
 * Calendar periods for the analytics views, on "stats days": local days that
 * start at the daily reset hour (see `statsDate` in `utils/tracking/local-time.ts`).
 *
 * All dates are "YYYY-MM-DD" strings and all arithmetic is calendar
 * arithmetic, so DST changes cannot shift a day. Weeks start on Monday.
 */
import { addDays } from '../tracking/local-time';

export type RangeKey = 'today' | 'week' | 'month' | 'year';

export const rangeOptions: { value: RangeKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
];

/**
 * Hour the day starts at, 0–23. Configurable reset times are not built yet,
 * so days start at midnight; every calculation below takes it as a parameter.
 */
export const DEFAULT_RESET_HOUR = 0;

/** An inclusive span of stats days. */
export interface Period {
  from: string;
  to: string;
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const WEEKDAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

function parts(date: string): { y: number; m: number; d: number } {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  return { y, m, d };
}

function format(y: number, m: number, d: number): string {
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}

/** Whole days from `from` to `to` (negative when `to` is earlier). */
export function daysBetween(from: string, to: string): number {
  const a = parts(from);
  const b = parts(to);
  return Math.round((Date.UTC(b.y, b.m - 1, b.d) - Date.UTC(a.y, a.m - 1, a.d)) / 86_400_000);
}

/** Day of the week, 0 = Sunday. */
export function weekday(date: string): number {
  const { y, m, d } = parts(date);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

/** The period of `range` that contains `date`. */
export function periodOf(range: RangeKey, date: string): Period {
  const { y, m } = parts(date);
  switch (range) {
    case 'today':
      return { from: date, to: date };
    case 'week': {
      const from = addDays(date, -((weekday(date) + 6) % 7));
      return { from, to: addDays(from, 6) };
    }
    case 'month':
      return { from: format(y, m, 1), to: format(y, m + 1, 0) };
    case 'year':
      return { from: format(y, 1, 1), to: format(y, 12, 31) };
  }
}

/** The period `n` periods after `period` (before it when `n` is negative). */
export function shiftPeriod(range: RangeKey, period: Period, n: number): Period {
  const { y, m } = parts(period.from);
  switch (range) {
    case 'today':
      return periodOf('today', addDays(period.from, n));
    case 'week':
      return periodOf('week', addDays(period.from, 7 * n));
    case 'month':
      return periodOf('month', format(y, m + n, 1));
    case 'year':
      return periodOf('year', format(y + n, 1, 1));
  }
}

/** The unit one chart point covers within a period of `range`. */
export type PointUnit = 'hour' | 'day' | 'month';

export function pointUnit(range: RangeKey): PointUnit {
  return range === 'today' ? 'hour' : range === 'year' ? 'month' : 'day';
}

/** Number of chart points in a period. */
export function pointCount(range: RangeKey, period: Period): number {
  if (range === 'today') return 24;
  if (range === 'year') return 12;
  return daysBetween(period.from, period.to) + 1;
}

/**
 * Index of the chart point an hourly record falls in, within the period that
 * starts at `period.from`. For "today" points are the day's hours in order
 * from the reset hour.
 */
export function pointIndex(
  range: RangeKey,
  period: Period,
  record: { statsDate: string; hour: number },
  resetHour: number,
): number {
  if (range === 'today') return (record.hour - resetHour + 24) % 24;
  if (range === 'year') return parts(record.statsDate).m - 1;
  return daysBetween(period.from, record.statsDate);
}

/** "3 PM" style label for an hour of the day. */
export function hourLabel(hour: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`;
}

/** Short and long labels for chart point `index` of a period. */
export function pointLabels(
  range: RangeKey,
  period: Period,
  index: number,
  resetHour: number,
): { label: string; longLabel: string } {
  if (range === 'today') {
    const label = hourLabel((index + resetHour) % 24);
    return { label, longLabel: label };
  }
  if (range === 'year') {
    const name = MONTH_NAMES[index] ?? '';
    return { label: name.slice(0, 3), longLabel: `${name} ${parts(period.from).y}` };
  }
  const date = addDays(period.from, index);
  const { m, d } = parts(date);
  const month = MONTH_NAMES[m - 1] ?? '';
  if (range === 'week') {
    return { label: WEEKDAY_NAMES[weekday(date)] ?? '', longLabel: `${WEEKDAY_NAMES[weekday(date)]}, ${d} ${month}` };
  }
  return { label: `${d} ${month.slice(0, 3)}`, longLabel: `${d} ${month}` };
}

/** "21 November", "1–2 December" or "30 November–2 December". */
export function formatDaySpan(from: string, to: string): string {
  const a = parts(from);
  const b = parts(to);
  const month = (m: number) => MONTH_NAMES[m - 1] ?? '';
  if (from === to) return `${a.d} ${month(a.m)}`;
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${month(b.m)}`;
  if (a.y === b.y) return `${a.d} ${month(a.m)}–${b.d} ${month(b.m)}`;
  return `${a.d} ${month(a.m)} ${a.y}–${b.d} ${month(b.m)} ${b.y}`;
}

/** Short label for one whole period in a trend: "Thu", "Nov 23", "Aug", "2026". */
export function trendLabel(range: RangeKey, period: Period): string {
  const { y, m, d } = parts(period.from);
  const month = (MONTH_NAMES[m - 1] ?? '').slice(0, 3);
  switch (range) {
    case 'today':
      return WEEKDAY_NAMES[weekday(period.from)] ?? '';
    case 'week':
      return `${month} ${d}`;
    case 'month':
      return month;
    case 'year':
      return String(y);
  }
}
