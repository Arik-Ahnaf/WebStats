/**
 * Today's usage that "Clear data" deleted, kept so Attention Guard still
 * counts it. Clearing browsing history must not hand back a site's daily
 * allowance: the time used before the wipe counts toward today's limits
 * until the next daily reset, then this is ignored.
 *
 * Saved in `browser.storage.local` under CARRIED_USAGE_KEY. Only the
 * background reads it; the analytics pages show the cleared (empty) history.
 */

/** `browser.storage.local` key of the saved `CarriedUsage`. */
export const CARRIED_USAGE_KEY = 'guard.carriedUsage';

export interface CarriedUsage {
  version: 1;
  /** The stats day the time was spent on ("YYYY-MM-DD"; days start at `resetHour`). */
  day: string;
  resetHour: number;
  /** Cleared time per registrable domain, in ms. */
  ms: Record<string, number>;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Returns the saved value if it is valid, otherwise null. */
export function restoreCarriedUsage(value: unknown): CarriedUsage | null {
  if (!isObject(value) || value.version !== 1) return null;
  const { day, resetHour, ms } = value;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (typeof resetHour !== 'number' || !Number.isInteger(resetHour) || resetHour < 0 || resetHour > 23) return null;
  if (!isObject(ms)) return null;
  const clean: Record<string, number> = {};
  for (const [domain, v] of Object.entries(ms)) {
    if (domain && typeof v === 'number' && Number.isFinite(v) && v > 0) clean[domain] = v;
  }
  return { version: 1, day, resetHour, ms: clean };
}

/**
 * The carried usage after clearing `usage` (today's time per domain) on `day`.
 * A second clear on the same day adds to the first; an older day is dropped.
 */
export function carryUsage(
  prev: CarriedUsage | null,
  day: string,
  resetHour: number,
  usage: ReadonlyMap<string, number>,
): CarriedUsage {
  const ms = prev && prev.day === day && prev.resetHour === resetHour ? { ...prev.ms } : {};
  for (const [domain, v] of usage) if (v > 0) ms[domain] = (ms[domain] ?? 0) + v;
  return { version: 1, day, resetHour, ms };
}

/** `usage` for `day` plus the time cleared earlier that day. Returns a new map. */
export function withCarriedUsage(
  usage: ReadonlyMap<string, number>,
  carried: CarriedUsage | null,
  day: string,
  resetHour: number,
): Map<string, number> {
  const out = new Map(usage);
  if (!carried || carried.day !== day || carried.resetHour !== resetHour) return out;
  for (const [domain, v] of Object.entries(carried.ms)) out.set(domain, (out.get(domain) ?? 0) + v);
  return out;
}
