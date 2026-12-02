/**
 * Local-time bucketing for usage data.
 *
 * Usage is stored per local calendar date and local hour of day, in the
 * timezone the browser was in when the time was spent. A trip abroad keeps
 * each hour where it happened on the user's clock, and a DST change only makes
 * one hour bucket longer (fall back: up to two real hours) or skips one
 * (spring forward). Nothing is stored in UTC, so a later timezone change does
 * not move past data.
 *
 * The daily reset hour is applied when reading (see `statsDate`), so changing
 * it re-groups history without rewriting it. Reset times are whole hours.
 */

const HOUR_MS = 3_600_000;

/** Local calendar date of a timestamp, as "YYYY-MM-DD". */
export function localDateKey(time: number): string {
  const d = new Date(time);
  const y = String(d.getFullYear()).padStart(4, '0');
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Local hour of day (0–23) of a timestamp. */
export function localHour(time: number): number {
  return new Date(time).getHours();
}

/**
 * Start of the next local hour after `time`. Across a DST change this is the
 * next instant the local hour changes, so it can be less or more than an hour
 * away.
 */
export function nextLocalHourStart(time: number): number {
  const d = new Date(time);
  d.setMinutes(0, 0, 0);
  d.setHours(d.getHours() + 1);
  const next = d.getTime();
  // Defensive: never stall or step backwards on an unusual zone transition.
  return next > time ? next : time + HOUR_MS;
}

export interface HourPiece {
  date: string;
  hour: number;
  ms: number;
}

/** Splits the interval [start, end) into pieces at local hour boundaries. */
export function splitByLocalHour(start: number, end: number): HourPiece[] {
  const pieces: HourPiece[] = [];
  let cursor = start;
  while (cursor < end) {
    const stop = Math.min(nextLocalHourStart(cursor), end);
    const date = localDateKey(cursor);
    const hour = localHour(cursor);
    const last = pieces[pieces.length - 1];
    if (last && last.date === date && last.hour === hour) last.ms += stop - cursor;
    else pieces.push({ date, hour, ms: stop - cursor });
    cursor = stop;
  }
  return pieces;
}

/** Adds whole days to a "YYYY-MM-DD" date. Calendar arithmetic, unaffected by DST. */
export function addDays(date: string, days: number): string {
  const [y = 1970, m = 1, d = 1] = date.split('-').map(Number);
  const utc = new Date(Date.UTC(y, m - 1, d + days));
  return utc.toISOString().slice(0, 10);
}

/**
 * The day a usage bucket counts toward when days start at `resetHour` (0–23)
 * instead of midnight. With a 4 AM reset, 2 AM on the 3rd belongs to the 2nd.
 */
export function statsDate(date: string, hour: number, resetHour: number): string {
  return hour < resetHour ? addDays(date, -1) : date;
}

/** The day `time` counts toward, given the daily reset hour. */
export function currentStatsDate(time: number, resetHour: number): string {
  return statsDate(localDateKey(time), localHour(time), resetHour);
}
