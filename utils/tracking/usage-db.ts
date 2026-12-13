/**
 * IndexedDB storage for usage history and the tracker's open session.
 *
 * `usage` holds one record per local date, local hour and domain, with the
 * active time, idle time and visits in that hour. `meta` holds the tracker state. The
 * tracker's usage and state are written in one transaction, so a crash can
 * never count the same time twice or lose a flush.
 *
 * Extension pages (popup, dashboard) share this database with the background
 * and can read it directly.
 */
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { addDays, statsDate } from './local-time';
import { mergeDeltas, restoreState, unflushedUsage, type TrackerState, type UsageDelta } from './tracker';

export const USAGE_DB_NAME = 'webstats';
const USAGE_DB_VERSION = 1;
const TRACKER_STATE_KEY = 'tracker';

export interface UsageRecord {
  /** Local calendar date, "YYYY-MM-DD". */
  date: string;
  /** Local hour of day, 0–23. */
  hour: number;
  /** Domain the time is grouped under (see `utils/tracking/domain.ts`). */
  domain: string;
  /** Active time in milliseconds. */
  ms: number;
  /**
   * Idle time in milliseconds: the domain was in front but the user was idle.
   * Missing in records written before idle time was tracked; read it as 0.
   */
  idleMs?: number;
  /** Visits that started in this hour. */
  visits: number;
}

type UsageKey = [date: string, hour: number, domain: string];

interface UsageSchema extends DBSchema {
  usage: { key: UsageKey; value: UsageRecord };
  meta: { key: string; value: unknown };
}

export type UsageDb = IDBPDatabase<UsageSchema>;

/** Opens (and creates or upgrades) the usage database. */
export function openUsageDb(name = USAGE_DB_NAME): Promise<UsageDb> {
  return openDB<UsageSchema>(name, USAGE_DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('usage', { keyPath: ['date', 'hour', 'domain'] });
        db.createObjectStore('meta');
      }
    },
  });
}

/** Reads the saved tracker state, or the initial state if there is none or it is invalid. */
export async function loadTrackerState(db: UsageDb): Promise<TrackerState> {
  return restoreState(await db.get('meta', TRACKER_STATE_KEY));
}

/** Adds usage and saves the tracker state in one transaction: either all of it is saved or none. */
export async function commitTracker(db: UsageDb, state: TrackerState, deltas: UsageDelta[]): Promise<void> {
  const tx = db.transaction(['usage', 'meta'], 'readwrite');
  // Every request promise rejects if the transaction aborts. Each is awaited
  // through Promise.all, but one may be created before a later request throws,
  // so give each a handler up front to keep an abort from surfacing as an
  // unhandled rejection.
  const handled = <T>(request: Promise<T>): Promise<T> => {
    request.catch(() => undefined);
    return request;
  };
  handled(tx.done);
  try {
    const usage = tx.objectStore('usage');
    const merged = mergeDeltas(deltas);
    const gets: Promise<UsageRecord | undefined>[] = [];
    for (const d of merged) gets.push(handled(usage.get([d.date, d.hour, d.domain])));
    const existing = await Promise.all(gets);

    const puts: Promise<unknown>[] = [];
    merged.forEach((d, i) => {
      const prev = existing[i];
      puts.push(
        handled(
          usage.put({
            date: d.date,
            hour: d.hour,
            domain: d.domain,
            ms: (prev?.ms ?? 0) + d.ms,
            idleMs: (prev?.idleMs ?? 0) + d.idleMs,
            visits: (prev?.visits ?? 0) + d.visits,
          }),
        ),
      );
    });
    puts.push(handled(tx.objectStore('meta').put(state, TRACKER_STATE_KEY)));
    await Promise.all(puts);
  } catch (error) {
    try {
      tx.abort();
    } catch {
      // The transaction already ended.
    }
    throw error;
  }
  await tx.done;
}

/**
 * Deletes all usage history and replaces the tracker state with `state`, in one
 * transaction. Settings and Attention Guard state live in `browser.storage` and
 * are not touched.
 */
export async function clearUsage(db: UsageDb, state: TrackerState): Promise<void> {
  const tx = db.transaction(['usage', 'meta'], 'readwrite');
  await Promise.all([tx.objectStore('usage').clear(), tx.objectStore('meta').put(state, TRACKER_STATE_KEY), tx.done]);
}

/** Stored usage for local calendar dates `from` to `to`, inclusive. */
export function readUsage(db: UsageDb, from: string, to: string): Promise<UsageRecord[]> {
  // Keys sort by date first; an array sorts after every number, so [to, []] is past all of `to`'s keys.
  return db.getAll('usage', IDBKeyRange.bound([from], [to, []]));
}

/**
 * Usage for the days `from` to `to` (inclusive) when each day starts at
 * `resetHour`, including the open session's time that is not flushed yet.
 * Each record gets the day it counts toward as `statsDate`.
 */
export async function readUsageForDays(
  db: UsageDb,
  from: string,
  to: string,
  resetHour: number,
): Promise<(UsageRecord & { idleMs: number; statsDate: string })[]> {
  const [stored, state] = await Promise.all([
    readUsage(db, from, resetHour > 0 ? addDays(to, 1) : to),
    loadTrackerState(db),
  ]);
  const records = mergeDeltas([...stored.map((r) => ({ ...r, idleMs: r.idleMs ?? 0 })), ...unflushedUsage(state)]);
  return records
    .map((r) => ({ ...r, statsDate: statsDate(r.date, r.hour, resetHour) }))
    .filter((r) => r.statsDate >= from && r.statsDate <= to);
}
