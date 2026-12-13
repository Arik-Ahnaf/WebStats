import 'fake-indexeddb/auto';
import { afterEach, describe, expect, it } from 'vitest';
import { INITIAL_STATE, type TrackerState } from './tracker';
import { useTimezone } from './test-timezone';
import { clearUsage, commitTracker, loadTrackerState, openUsageDb, readUsage, readUsageForDays, type UsageDb } from './usage-db';

let dbCount = 0;
let db: UsageDb;

async function freshDb(): Promise<UsageDb> {
  db = await openUsageDb(`usage-test-${++dbCount}`);
  return db;
}

afterEach(() => db?.close());

const state = (session: TrackerState['session'] = null): TrackerState => ({ version: 1, session, lastRun: null });

describe('usage database', () => {
  useTimezone('America/New_York');

  it('starts empty with the initial tracker state', async () => {
    await freshDb();
    await expect(loadTrackerState(db)).resolves.toEqual(INITIAL_STATE);
    await expect(readUsage(db, '2000-01-01', '2100-01-01')).resolves.toEqual([]);
  });

  it('adds usage to existing buckets and saves the state', async () => {
    await freshDb();
    const s = state({ domain: 'a.com', startedAt: 1, lastSeenAt: 3, flushedUntil: 2, visit: 'counted' });
    await commitTracker(db, s, [
      { date: '2026-12-02', hour: 10, domain: 'a.com', ms: 1000, idleMs: 0, visits: 1 },
      { date: '2026-12-02', hour: 10, domain: 'a.com', ms: 500, idleMs: 0, visits: 0 },
    ]);
    await commitTracker(db, s, [{ date: '2026-12-02', hour: 10, domain: 'a.com', ms: 250, idleMs: 0, visits: 1 }]);

    await expect(readUsage(db, '2026-12-02', '2026-12-02')).resolves.toEqual([
      { date: '2026-12-02', hour: 10, domain: 'a.com', ms: 1750, idleMs: 0, visits: 2 },
    ]);
    await expect(loadTrackerState(db)).resolves.toEqual(s);
  });

  it('reads an inclusive range of dates', async () => {
    await freshDb();
    const day = (date: string, hour: number) => ({ date, hour, domain: 'a.com', ms: 1, idleMs: 0, visits: 0 });
    await commitTracker(db, state(), [
      day('2026-11-30', 23),
      day('2026-12-01', 0),
      day('2026-12-01', 23),
      day('2026-12-02', 5),
      day('2026-12-03', 0),
    ]);
    const rows = await readUsage(db, '2026-12-01', '2026-12-02');
    expect(rows.map((r) => `${r.date} ${r.hour}`)).toEqual(['2026-12-01 0', '2026-12-01 23', '2026-12-02 5']);
  });

  it('never saves half a commit', async () => {
    await freshDb();
    const before = state({ domain: 'a.com', startedAt: 1, lastSeenAt: 1, flushedUntil: 1, visit: 'pending' });
    await commitTracker(db, before, [{ date: '2026-12-02', hour: 1, domain: 'a.com', ms: 10, idleMs: 0, visits: 0 }]);

    const after = state(null);
    const bad = { date: '2026-12-02', hour: Number.NaN, domain: 'a.com', ms: 5, idleMs: 0, visits: 0 }; // NaN is not a valid key
    const good = (hour: number) => ({ date: '2026-12-02', hour, domain: 'a.com', ms: 99, idleMs: 0, visits: 0 });
    await expect(commitTracker(db, after, [good(1), good(2), bad])).rejects.toThrow();

    await expect(readUsage(db, '2026-12-02', '2026-12-02')).resolves.toEqual([
      { date: '2026-12-02', hour: 1, domain: 'a.com', ms: 10, idleMs: 0, visits: 0 },
    ]);
    await expect(loadTrackerState(db)).resolves.toEqual(before);
  });

  it('groups hours into days by the reset hour and includes unflushed time', async () => {
    await freshDb();
    const lastSeen = Date.parse('2026-12-03T02:30:00-05:00');
    const open = state({
      domain: 'b.com',
      startedAt: lastSeen - 60_000,
      flushedUntil: lastSeen - 60_000,
      lastSeenAt: lastSeen,
      visit: 'pending',
    });
    await commitTracker(db, open, [
      { date: '2026-12-02', hour: 3, domain: 'a.com', ms: 1000, idleMs: 0, visits: 1 }, // before a 4 AM reset: Dec 1
      { date: '2026-12-02', hour: 4, domain: 'a.com', ms: 2000, idleMs: 0, visits: 1 }, // Dec 2
      { date: '2026-12-03', hour: 1, domain: 'a.com', ms: 4000, idleMs: 0, visits: 0 }, // still Dec 2
      { date: '2026-12-03', hour: 4, domain: 'a.com', ms: 8000, idleMs: 0, visits: 0 }, // Dec 3
    ]);

    const dec2 = await readUsageForDays(db, '2026-12-02', '2026-12-02', 4);
    const totals = (rows: typeof dec2) =>
      Object.fromEntries(
        [...new Set(rows.map((r) => r.domain))].map((d) => [
          d,
          rows.filter((r) => r.domain === d).reduce((s, r) => ({ ms: s.ms + r.ms, idleMs: 0, visits: s.visits + r.visits }), {
            ms: 0,
            visits: 0,
          }),
        ]),
      );
    expect(dec2.every((r) => r.statsDate === '2026-12-02')).toBe(true);
    expect(totals(dec2)).toEqual({ 'a.com': { ms: 6000, idleMs: 0, visits: 1 }, 'b.com': { ms: 60_000, idleMs: 0, visits: 1 } });

    const midnight = await readUsageForDays(db, '2026-12-02', '2026-12-02', 0);
    expect(totals(midnight)).toEqual({ 'a.com': { ms: 3000, idleMs: 0, visits: 2 } });
  });

  it('clears all usage and resets the tracker state in one step', async () => {
    await freshDb();
    const open = state({ domain: 'a.com', startedAt: 1, lastSeenAt: 5, flushedUntil: 2, visit: 'counted' });
    await commitTracker(db, open, [
      { date: '2025-01-01', hour: 3, domain: 'a.com', ms: 1000, idleMs: 0, visits: 1 },
      { date: '2026-12-02', hour: 10, domain: 'b.com', ms: 2000, idleMs: 0, visits: 2 },
    ]);

    await clearUsage(db, INITIAL_STATE);
    await expect(readUsage(db, '2000-01-01', '2100-01-01')).resolves.toEqual([]);
    await expect(loadTrackerState(db)).resolves.toEqual(INITIAL_STATE);
    // The open session's unflushed time is gone too.
    await expect(readUsageForDays(db, '2000-01-01', '2100-01-01', 0)).resolves.toEqual([]);
  });
});
