/**
 * Reads usage records for extension pages. Past days do not change while a
 * page is open, so they are read once and cached; the current day is read
 * again on every call, including the open session's unflushed time.
 */
import { addDays } from '../tracking/local-time';
import { openUsageDb, readUsageForDays, type UsageDb } from '../tracking/usage-db';
import type { Period } from './periods';
import type { StatRecord } from './views';

export interface UsageLoader {
  (span: Period, today: string, resetHour: number): Promise<StatRecord[]>;
  /** Forgets the cached past days, such as after the user cleared their data. */
  reset(): void;
}

export function createUsageLoader(open: () => Promise<UsageDb>): UsageLoader {
  let db: Promise<UsageDb> | null = null;
  const past = new Map<string, Promise<StatRecord[]>>();

  const load = async (span: Period, today: string, resetHour: number) => {
    db ??= open().catch((error: unknown) => {
      db = null;
      throw error;
    });
    const handle = await db;
    const reads: Promise<StatRecord[]>[] = [];

    const yesterday = addDays(today, -1);
    if (span.from <= yesterday) {
      const end = span.to < yesterday ? span.to : yesterday;
      const key = `${span.from}|${end}|${resetHour}`;
      let cached = past.get(key);
      if (!cached) {
        cached = readUsageForDays(handle, span.from, end, resetHour);
        past.set(key, cached);
        cached.catch(() => past.delete(key));
      }
      reads.push(cached);
    }
    if (span.to >= today) {
      reads.push(readUsageForDays(handle, span.from > today ? span.from : today, span.to, resetHour));
    }
    return (await Promise.all(reads)).flat();
  };
  return Object.assign(load, { reset: () => past.clear() });
}

/** The shared loader for this page. */
export const loadUsage = createUsageLoader(() => openUsageDb());
