import 'fake-indexeddb/auto';
import { describe, expect, it, vi } from 'vitest';
import { useTimezone } from '../tracking/test-timezone';
import { clearUsage, commitTracker, openUsageDb } from '../tracking/usage-db';
import { INITIAL_STATE } from '../tracking/tracker';
import { createUsageLoader } from './load';

describe('createUsageLoader', () => {
  useTimezone('America/New_York');

  it('caches past days and re-reads today, including unflushed time', async () => {
    const db = await openUsageDb('load-test');
    try {
      const open = vi.fn(async () => db);
      const load = createUsageLoader(open);
      await commitTracker(db, INITIAL_STATE, [
        { date: '2026-12-01', hour: 9, domain: 'a.com', ms: 60_000, idleMs: 0, visits: 1 },
        { date: '2026-12-02', hour: 9, domain: 'a.com', ms: 60_000, idleMs: 0, visits: 1 },
      ]);
      const span = { from: '2026-12-01', to: '2026-12-02' };
      const total = (rows: { ms: number }[]) => rows.reduce((s, r) => s + r.ms, 0);
      expect(total(await load(span, '2026-12-02', 0))).toBe(120_000);

      // New time on both days, plus an open session today that is not flushed yet.
      const lastSeen = Date.parse('2026-12-02T10:00:30-05:00');
      await commitTracker(
        db,
        {
          version: 1,
          session: { domain: 'b.com', startedAt: lastSeen - 30_000, flushedUntil: lastSeen - 30_000, lastSeenAt: lastSeen, visit: 'none' },
          lastRun: null,
        },
        [
          { date: '2026-12-01', hour: 9, domain: 'a.com', ms: 5_000, idleMs: 0, visits: 0 },
          { date: '2026-12-02', hour: 9, domain: 'a.com', ms: 10_000, idleMs: 0, visits: 0 },
        ],
      );
      const rows = await load(span, '2026-12-02', 0);
      // Yesterday comes from the cache; today is fresh and includes b.com's 30 unflushed seconds.
      expect(total(rows.filter((r) => r.statsDate === '2026-12-01'))).toBe(60_000);
      expect(total(rows.filter((r) => r.statsDate === '2026-12-02'))).toBe(100_000);
      expect(open).toHaveBeenCalledTimes(1);
    } finally {
      db.close();
    }
  });

  it('forgets cached past days on reset, so cleared data disappears', async () => {
    const db = await openUsageDb('load-reset-test');
    try {
      const load = createUsageLoader(async () => db);
      await commitTracker(db, INITIAL_STATE, [{ date: '2026-12-01', hour: 9, domain: 'a.com', ms: 60_000, idleMs: 0, visits: 1 }]);
      const span = { from: '2026-12-01', to: '2026-12-02' };
      expect(await load(span, '2026-12-02', 0)).toHaveLength(1);

      await clearUsage(db, INITIAL_STATE);
      expect(await load(span, '2026-12-02', 0)).toHaveLength(1); // still cached
      load.reset();
      expect(await load(span, '2026-12-02', 0)).toEqual([]);
    } finally {
      db.close();
    }
  });
});
