import { beforeEach, describe, expect, it } from 'vitest';
import {
  FLUSH_MS,
  HEARTBEAT_MS,
  INITIAL_STATE,
  MAX_GAP_MS,
  MIN_VISIT_MS,
  VISIT_GAP_MS,
  restoreState,
  step,
  unflushedUsage,
  type TrackerState,
  type UsageDelta,
} from './tracker';
import { setTimezone, useTimezone } from './test-timezone';

const SEC = 1000;
const MIN = 60 * SEC;
const T0 = Date.parse('2026-12-02T10:00:00-05:00');

/** Drives the tracker like the background does and keeps a fake usage table. */
function harness() {
  let state: TrackerState = INITIAL_STATE;
  const stored: UsageDelta[] = [];
  return {
    get state() {
      return state;
    },
    stored,
    step(now: number, domain: string | null, freshStart = false, idle = false) {
      const result = step(state, { now, domain, freshStart, idle });
      state = result.state;
      stored.push(...result.deltas);
      return result;
    },
    /** Steps every heartbeat from `from` to `to` (inclusive) on one domain. */
    browse(domain: string | null, from: number, to: number) {
      for (let t = from; t <= to; t += HEARTBEAT_MS) this.step(t, domain);
      if ((to - from) % HEARTBEAT_MS !== 0) this.step(to, domain);
    },
    /** Steps every heartbeat from `from` to `to` (inclusive) while idle on one domain. */
    idle(domain: string, from: number, to: number) {
      for (let t = from; t <= to; t += HEARTBEAT_MS) this.step(t, domain, false, true);
    },
    /** Stored plus unflushed idle time per domain. */
    idleTotals() {
      const out: Record<string, number> = {};
      for (const d of [...stored, ...unflushedUsage(state)]) out[d.domain] = (out[d.domain] ?? 0) + d.idleMs;
      return out;
    },
    /** Stored plus unflushed usage per domain. */
    totals(includeUnflushed = true) {
      const all = includeUnflushed ? [...stored, ...unflushedUsage(state)] : stored;
      const out: Record<string, { ms: number; visits: number }> = {};
      for (const d of all) {
        const t = (out[d.domain] ??= { ms: 0, visits: 0 });
        t.ms += d.ms;
        t.visits += d.visits;
      }
      return out;
    },
  };
}

describe('tracker', () => {
  useTimezone('America/New_York');
  let h: ReturnType<typeof harness>;
  beforeEach(() => {
    h = harness();
  });

  it('counts time on the active domain and switches on tab change', () => {
    h.browse('youtube.com', T0, T0 + 30 * SEC);
    h.browse('github.com', T0 + 30 * SEC, T0 + 50 * SEC);
    h.step(T0 + 50 * SEC, null); // window lost focus

    expect(h.state.session).toBeNull();
    expect(h.totals()).toEqual({
      'youtube.com': { ms: 30 * SEC, visits: 1 },
      'github.com': { ms: 20 * SEC, visits: 1 },
    });
  });

  it('stops counting while nothing is tracked and resumes after', () => {
    h.browse('youtube.com', T0, T0 + 10 * SEC);
    h.step(T0 + 10 * SEC, null); // idle, unfocused or an untracked page
    expect(h.step(T0 + 20 * SEC, null).changed).toBe(false);
    h.browse('youtube.com', T0 + 5 * MIN, T0 + 5 * MIN + 20 * SEC);

    // The pause is shorter than VISIT_GAP_MS, so it is still one visit.
    expect(h.totals()).toEqual({ 'youtube.com': { ms: 30 * SEC, visits: 1 } });
  });

  it('counts idle time apart from active time, without adding or splitting visits', () => {
    h.browse('youtube.com', T0, T0 + 20 * SEC);
    h.idle('youtube.com', T0 + 20 * SEC, T0 + 2 * MIN + 20 * SEC);
    expect(h.state.session).toMatchObject({ domain: 'youtube.com', idle: true, visit: 'none' });
    h.browse('youtube.com', T0 + 2 * MIN + 20 * SEC, T0 + 2 * MIN + 30 * SEC);
    h.step(T0 + 2 * MIN + 30 * SEC, null);

    expect(h.totals()).toEqual({ 'youtube.com': { ms: 30 * SEC, visits: 1 } });
    expect(h.idleTotals()).toEqual({ 'youtube.com': 2 * MIN });
    // The idle run was flushed every FLUSH_MS like an active one.
    expect(h.stored.some((d) => d.idleMs > 0 && d.ms === 0)).toBe(true);
  });

  it('ends idle time when the user switches to another site or locks the screen', () => {
    h.idle('youtube.com', T0, T0 + 30 * SEC);
    h.browse('github.com', T0 + 30 * SEC, T0 + 40 * SEC);
    h.step(T0 + 40 * SEC, null);
    expect(h.idleTotals()).toEqual({ 'youtube.com': 30 * SEC, 'github.com': 0 });
    expect(h.totals()['github.com']).toEqual({ ms: 10 * SEC, visits: 1 });
  });

  it('restores sessions saved before idle time existed, and idle sessions', () => {
    const old = { domain: 'a.com', startedAt: T0, lastSeenAt: T0 + SEC, flushedUntil: T0, visit: 'counted' };
    expect(restoreState({ version: 1, session: old, lastRun: null }).session).toEqual(old);
    expect(restoreState({ version: 1, session: { ...old, idle: true }, lastRun: null }).session?.idle).toBe(true);
    expect(restoreState({ version: 1, session: { ...old, idle: 'yes' }, lastRun: null }).session).toBeNull();
  });

  it('counts a new visit when switching back to a domain from another one', () => {
    h.browse('google.com', T0, T0 + 10 * SEC);
    h.browse('youtube.com', T0 + 10 * SEC, T0 + 20 * SEC);
    h.browse('google.com', T0 + 20 * SEC, T0 + 30 * SEC);
    h.step(T0 + 30 * SEC, null);
    expect(h.totals()['google.com']).toEqual({ ms: 20 * SEC, visits: 2 });
  });

  it('counts a new visit when returning after VISIT_GAP_MS', () => {
    h.browse('google.com', T0, T0 + 10 * SEC);
    h.step(T0 + 10 * SEC, null);
    h.browse('google.com', T0 + 10 * SEC + VISIT_GAP_MS, T0 + 20 * SEC + VISIT_GAP_MS);
    h.step(T0 + 20 * SEC + VISIT_GAP_MS, null);
    expect(h.totals()['google.com']).toEqual({ ms: 20 * SEC, visits: 2 });
  });

  it('adds time but no visit for runs shorter than MIN_VISIT_MS', () => {
    h.browse('google.com', T0, T0 + 10 * SEC);
    h.step(T0 + 10 * SEC, 'reddit.com'); // tabbed past reddit
    h.step(T0 + 10 * SEC + MIN_VISIT_MS - 1, 'google.com');
    h.step(T0 + 20 * SEC, null);
    expect(h.totals()).toEqual({
      'google.com': { ms: 20 * SEC - (MIN_VISIT_MS - 1), visits: 1 },
      'reddit.com': { ms: MIN_VISIT_MS - 1, visits: 0 },
    });
  });

  it('writes an open session to the usage table every FLUSH_MS', () => {
    h.browse('youtube.com', T0, T0 + 2 * MIN + 30 * SEC);
    const flushed = h.totals(false)['youtube.com'];
    expect(flushed).toEqual({ ms: 2 * MIN, visits: 1 });
    expect(h.state.session?.flushedUntil).toBe(T0 + 2 * MIN);
    // Stored plus unflushed is the whole run.
    expect(h.totals()['youtube.com']).toEqual({ ms: 2 * MIN + 30 * SEC, visits: 1 });
  });

  it('splits a session across local hours', () => {
    const start = Date.parse('2026-12-02T10:59:30-05:00');
    h.browse('youtube.com', start, start + MIN);
    h.step(start + MIN, null);
    expect(h.stored.filter((d) => d.ms > 0).map(({ date, hour, ms }) => ({ date, hour, ms }))).toEqual([
      { date: '2026-12-02', hour: 10, ms: 30 * SEC },
      { date: '2026-12-02', hour: 11, ms: 30 * SEC },
    ]);
    expect(h.stored.find((d) => d.visits > 0)).toMatchObject({ hour: 10, visits: 1 });
  });

  it('continues across a service worker suspend shorter than MAX_GAP_MS', () => {
    h.browse('youtube.com', T0, T0 + 5 * SEC);
    // The worker slept; the fallback alarm wakes it a minute later.
    h.step(T0 + 65 * SEC, 'youtube.com');
    h.step(T0 + 65 * SEC, null);
    expect(h.totals()['youtube.com']).toEqual({ ms: 65 * SEC, visits: 1 });
  });

  it('closes the session at its last heartbeat after a gap longer than MAX_GAP_MS', () => {
    h.browse('youtube.com', T0, T0 + 5 * SEC);
    const wake = T0 + 5 * SEC + MAX_GAP_MS + 1; // computer slept
    h.step(wake, 'youtube.com');
    h.step(wake + 10 * SEC, null);
    // 5s before the sleep, 10s after; the sleep itself is not counted.
    expect(h.totals()['youtube.com']).toEqual({ ms: 15 * SEC, visits: 1 });
  });

  it('recovers after a browser restart, keeping time up to the last heartbeat', () => {
    h.browse('youtube.com', T0, T0 + 20 * SEC);
    const saved = structuredClone(h.state);

    // The browser closed 3s after the last heartbeat and reopened 30s later.
    const result = step(saved, { now: T0 + 53 * SEC, domain: 'github.com', freshStart: true });
    const youtube = result.deltas.filter((d) => d.domain === 'youtube.com').reduce((s, d) => s + d.ms, 0);
    expect(youtube).toBe(20 * SEC);
    expect(result.deltas.reduce((s, d) => s + d.visits, 0)).toBe(1);
    expect(result.state.session).toMatchObject({ domain: 'github.com', startedAt: T0 + 53 * SEC });
  });

  it('does not count a restart gap even when it is short', () => {
    h.browse('youtube.com', T0, T0 + 20 * SEC);
    h.step(T0 + 30 * SEC, 'youtube.com', true);
    h.step(T0 + 40 * SEC, null);
    expect(h.totals()['youtube.com']).toEqual({ ms: 30 * SEC, visits: 1 });
  });

  it('closes the session when the clock jumps backwards', () => {
    h.browse('youtube.com', T0, T0 + 20 * SEC);
    h.step(T0 + 10 * SEC, 'youtube.com');
    expect(h.totals(false)['youtube.com']?.ms).toBe(20 * SEC);
    expect(h.state.session?.startedAt).toBe(T0 + 10 * SEC);
  });

  it('records time in the local zone it was spent in when the timezone changes', () => {
    try {
      h.browse('youtube.com', T0, T0 + FLUSH_MS); // 10:00–10:01 in New York
      setTimezone('Asia/Tokyo');
      h.browse('youtube.com', T0 + FLUSH_MS, T0 + 2 * FLUSH_MS); // 00:01–00:02 on Dec 3 in Tokyo
      h.step(T0 + 2 * FLUSH_MS, null);
    } finally {
      setTimezone('America/New_York');
    }
    expect(h.stored.filter((d) => d.ms > 0).map(({ date, hour, ms }) => ({ date, hour, ms }))).toEqual([
      { date: '2026-12-02', hour: 10, ms: MIN },
      { date: '2026-12-03', hour: 0, ms: MIN },
    ]);
  });

  it('does not report a change when nothing is tracked', () => {
    expect(h.step(T0, null).changed).toBe(false);
    expect(h.state).toEqual(INITIAL_STATE);
  });
});

describe('restoreState', () => {
  it('falls back to the initial state for missing or invalid data', () => {
    expect(restoreState(undefined)).toEqual(INITIAL_STATE);
    expect(restoreState('nope')).toEqual(INITIAL_STATE);
    expect(restoreState({ version: 2, session: null, lastRun: null })).toEqual(INITIAL_STATE);
    expect(
      restoreState({
        version: 1,
        session: { domain: 'a.com', startedAt: 10, lastSeenAt: 5, flushedUntil: 7, visit: 'none' },
        lastRun: { domain: 'b.com', endedAt: 'x' },
      }),
    ).toEqual(INITIAL_STATE);
  });

  it('round-trips a saved state', () => {
    const state: TrackerState = {
      version: 1,
      session: { domain: 'a.com', startedAt: 1, lastSeenAt: 9, flushedUntil: 5, visit: 'counted' },
      lastRun: { domain: 'b.com', endedAt: 0 },
    };
    expect(restoreState(structuredClone(state))).toEqual(state);
  });
});
