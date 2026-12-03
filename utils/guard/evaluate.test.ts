import { describe, expect, it } from 'vitest';
import { DEFAULT_GUARD_SETTINGS, type GuardSettings } from '../settings/guard';
import { setTimezone, useTimezone } from '../tracking/test-timezone';
import { canExhaust, dayStartsAt, dismissBlock, evaluateGuard, isDomainBlocked, nextResetAt, todaysRules } from './evaluate';
import { findBlock, restoreGuardState, type GuardState } from './state';

const MIN = 60_000;
const at = (iso: string) => Date.parse(iso);
const NOON = at('2026-12-02T12:00:00-05:00');

const settings = (patch: Partial<GuardSettings> = {}): GuardSettings => ({
  ...DEFAULT_GUARD_SETTINGS,
  groups: [{ id: 'video', name: 'Video', minutes: 60, enabled: true }],
  sites: [
    { domain: 'instagram.com', minutes: 30, groupId: null },
    { domain: 'youtube.com', minutes: null, groupId: 'video' },
    { domain: 'm.twitch.tv', minutes: null, groupId: 'video' },
    { domain: 'netflix.com', minutes: 10, groupId: 'video' },
  ],
  ...patch,
});

const usage = (entries: Record<string, number>) =>
  new Map(Object.entries(entries).map(([domain, minutes]) => [domain, minutes * MIN]));

function run(prev: GuardState | null, s: GuardSettings, use: Record<string, number>, now = NOON): GuardState {
  return evaluateGuard(prev, { now, resetHour: 0, settings: s, usage: usage(use) });
}

describe('evaluateGuard', () => {
  useTimezone('America/New_York');

  it('blocks a site once its individual limit is used up', () => {
    const s = settings();
    expect(run(null, s, { 'instagram.com': 29.9 }).blocked).toEqual([]);
    const state = run(null, s, { 'instagram.com': 30 });
    expect(state.blocked).toEqual([{ domain: 'instagram.com', key: 'site:instagram.com' }]);
    expect(state.exhausted).toEqual(['site:instagram.com']);
    expect(state.day).toBe('2026-12-02');
    expect(state.resetsAt).toBe(at('2026-12-03T00:00:00-05:00'));
  });

  it('counts a group limit across its sites and blocks all of them', () => {
    const s = settings();
    // youtube 40 + twitch (counted as twitch.tv) 19 = 59 of 60.
    expect(run(null, s, { 'youtube.com': 40, 'twitch.tv': 19 }).blocked).toEqual([]);
    const state = run(null, s, { 'youtube.com': 40, 'twitch.tv': 20 });
    expect(state.blocked).toEqual([
      { domain: 'youtube.com', key: 'group:video' },
      { domain: 'twitch.tv', key: 'group:video' },
    ]);
  });

  it("uses a site's individual limit instead of its group's", () => {
    const s = settings();
    // netflix has its own 10 minutes and does not count toward the group.
    const state = run(null, s, { 'netflix.com': 10, 'youtube.com': 55 });
    expect(state.blocked).toEqual([{ domain: 'netflix.com', key: 'site:netflix.com' }]);
    expect(run(null, s, { 'netflix.com': 100 }).blocked.map((b) => b.key)).toEqual(['site:netflix.com']);
  });

  it('ignores group limits while shared limits or the group are off', () => {
    const use = { 'youtube.com': 90 };
    expect(run(null, settings({ sharedLimitsEnabled: false }), use).blocked).toEqual([]);
    const off = settings();
    off.groups[0]!.enabled = false;
    expect(run(null, off, use).blocked).toEqual([]);
  });

  it('counts two entries of one site once in a group', () => {
    const s = settings({
      groups: [{ id: 'g', name: 'G', minutes: 10, enabled: true }],
      sites: [
        { domain: 'youtube.com', minutes: null, groupId: 'g' },
        { domain: 'm.youtube.com', minutes: null, groupId: 'g' },
      ],
    });
    expect(run(null, s, { 'youtube.com': 6 }).blocked).toEqual([]);
  });

  it('keeps a used-up limit blocked until the reset, even if usage reads lower later', () => {
    const s = settings();
    const blocked = run(null, s, { 'instagram.com': 31 });
    expect(run(blocked, s, {}).blocked).toEqual(blocked.blocked);
  });

  it('starts a new day at the reset: blocks and dismissals are cleared', () => {
    const s = settings();
    let state = run(null, s, { 'instagram.com': 31, 'youtube.com': 61 });
    state = dismissBlock(state, 'group:video', 'www.youtube.com', NOON)!;
    expect(state.dismissed).toEqual(['group:video']);

    const before = run(state, s, { 'instagram.com': 31, 'youtube.com': 61 }, at('2026-12-02T23:59:59-05:00'));
    expect(before.blocked.map((b) => b.key)).toEqual(['site:instagram.com']);

    const after = run(state, s, {}, at('2026-12-03T00:00:00-05:00'));
    expect(after.day).toBe('2026-12-03');
    expect(after.blocked).toEqual([]);
    expect(after.exhausted).toEqual([]);
    expect(after.dismissed).toEqual([]);
  });

  it('starts the day at a custom reset hour', () => {
    const s = settings();
    const late = evaluateGuard(null, {
      now: at('2026-12-03T03:00:00-05:00'),
      resetHour: 4,
      settings: s,
      usage: usage({ 'instagram.com': 31 }),
    });
    expect(late.day).toBe('2026-12-02');
    expect(late.resetsAt).toBe(at('2026-12-03T04:00:00-05:00'));
    expect(late.blocked).toHaveLength(1);
    const next = evaluateGuard(late, { now: late.resetsAt, resetHour: 4, settings: s, usage: new Map() });
    expect(next.day).toBe('2026-12-03');
    expect(next.blocked).toEqual([]);
  });

  describe('limit changes during the day', () => {
    const start = settings({ sites: [{ domain: 'instagram.com', minutes: 30, groupId: null }], groups: [] });
    const morning = run(null, start, {});

    it('waits for the next day to raise or remove a limit', () => {
      const raised = settings({ sites: [{ domain: 'instagram.com', minutes: 120, groupId: null }], groups: [] });
      expect(run(morning, raised, { 'instagram.com': 30 }).blocked).toHaveLength(1);
      const removed = settings({ sites: [], groups: [] });
      expect(run(morning, removed, { 'instagram.com': 30 }).blocked).toHaveLength(1);
      // Tomorrow the edits apply.
      const tomorrow = at('2026-12-03T12:00:00-05:00');
      expect(run(morning, raised, { 'instagram.com': 30 }, tomorrow).blocked).toEqual([]);
      expect(run(morning, removed, { 'instagram.com': 500 }, tomorrow).limits.sites).toEqual([]);
    });

    it('applies a new or lowered limit at once', () => {
      const lowered = settings({ sites: [{ domain: 'instagram.com', minutes: 5, groupId: null }], groups: [] });
      expect(run(morning, lowered, { 'instagram.com': 5 }).blocked).toHaveLength(1);
      const added = settings({
        groups: [],
        sites: [
          { domain: 'instagram.com', minutes: 30, groupId: null },
          { domain: 'reddit.com', minutes: 1, groupId: null },
        ],
      });
      expect(run(morning, added, { 'reddit.com': 1 }).blocked).toEqual([{ domain: 'reddit.com', key: 'site:reddit.com' }]);
    });

    it("keeps today's copy of the limits as they were at the reset", () => {
      const edited = settings({ sites: [{ domain: 'instagram.com', minutes: 120, groupId: null }], groups: [] });
      expect(run(morning, edited, {}).limits).toEqual(morning.limits);
      expect(todaysRules(morning.limits, edited)).toEqual([
        { key: 'site:instagram.com', minutes: 30, domains: ['instagram.com'] },
      ]);
    });
  });

  it('applies the on/off switch and Aggressive mode at once, keeping used-up limits', () => {
    const s = settings();
    const blocked = run(null, s, { 'instagram.com': 31 });
    const off = run(blocked, { ...s, enabled: false }, { 'instagram.com': 31 });
    expect(off.blocked).toEqual([]);
    expect(off.exhausted).toEqual(['site:instagram.com']);
    expect(findBlock(off, 'instagram.com', NOON)).toBeNull();
    const on = run(off, { ...s, mode: 'aggressive' }, {});
    expect(on.mode).toBe('aggressive');
    expect(on.blocked).toEqual(blocked.blocked);
  });

  it('applies Aggressive mode at once but waits for the reset to go back to Light', () => {
    const s = settings();
    const aggressive = run(null, { ...s, mode: 'aggressive' }, { 'instagram.com': 31 });
    const light = run(aggressive, { ...s, mode: 'light' }, { 'instagram.com': 31 });
    expect(light.mode).toBe('aggressive');
    expect(dismissBlock(light, 'site:instagram.com', 'instagram.com', NOON)).toBeNull();
    const tomorrow = run(light, { ...s, mode: 'light' }, {}, NOON + 24 * 60 * MIN);
    expect(tomorrow.mode).toBe('light');
  });

  it('survives a browser restart through storage', () => {
    let state = run(null, settings(), { 'instagram.com': 31, 'youtube.com': 61 });
    state = dismissBlock(state, 'site:instagram.com', 'instagram.com', NOON)!;
    const restored = restoreGuardState(JSON.parse(JSON.stringify(state)));
    expect(restored).toEqual(state);
    const later = run(restored, settings(), { 'instagram.com': 40, 'youtube.com': 70 }, NOON + 60 * MIN);
    expect(later.dismissed).toEqual(['site:instagram.com']);
    expect(later.blocked.map((b) => b.key)).toEqual(['group:video', 'group:video']);
  });
});

describe('dismissBlock', () => {
  useTimezone('America/New_York');
  const s = settings();
  const state = run(null, s, { 'instagram.com': 31, 'youtube.com': 61 });

  it('lifts one limit in Light mode, for every site under it', () => {
    const next = dismissBlock(state, 'group:video', 'm.youtube.com', NOON)!;
    expect(next.dismissed).toEqual(['group:video']);
    expect(next.blocked).toEqual([{ domain: 'instagram.com', key: 'site:instagram.com' }]);
    expect(findBlock(next, 'www.twitch.tv', NOON)).toBeNull();
    expect(findBlock(next, 'instagram.com', NOON)).not.toBeNull();
    // Still dismissed after the next evaluation.
    expect(run(next, s, { 'instagram.com': 31, 'youtube.com': 90 }).dismissed).toEqual(['group:video']);
  });

  it('refuses in Aggressive mode', () => {
    const aggressive = run(state, { ...s, mode: 'aggressive' }, {});
    expect(dismissBlock(aggressive, 'group:video', 'youtube.com', NOON)).toBeNull();
  });

  it('refuses a limit that does not block the page', () => {
    expect(dismissBlock(state, 'group:video', 'instagram.com', NOON)).toBeNull();
    expect(dismissBlock(state, 'site:reddit.com', 'reddit.com', NOON)).toBeNull();
    expect(dismissBlock(null, 'group:video', 'youtube.com', NOON)).toBeNull();
  });
});

describe('blocked domains', () => {
  useTimezone('America/New_York');
  const state = run(null, settings(), { 'instagram.com': 31 });

  it('reports a blocked domain to the tracker until the reset', () => {
    expect(isDomainBlocked(state, 'instagram.com', NOON)).toBe(true);
    expect(isDomainBlocked(state, 'youtube.com', NOON)).toBe(false);
    expect(isDomainBlocked(state, 'instagram.com', state.resetsAt)).toBe(false);
  });

  it('knows which tracked time can still use up a limit', () => {
    const rules = todaysRules(state.limits, settings());
    expect(canExhaust(rules, state.exhausted, 'youtube.com')).toBe(true);
    expect(canExhaust(rules, state.exhausted, 'instagram.com')).toBe(false);
    expect(canExhaust(rules, state.exhausted, 'example.com')).toBe(false);
  });
});

describe('reset times', () => {
  useTimezone('America/New_York');

  it('ends a day at the next reset, across DST changes', () => {
    expect(nextResetAt('2026-03-07', 0)).toBe(at('2026-03-08T00:00:00-05:00'));
    // 2 AM does not exist on 2026-03-08; the day starts when clocks reach 3 AM.
    expect(dayStartsAt('2026-03-08', 2)).toBe(at('2026-03-08T03:00:00-04:00'));
    expect(nextResetAt('2026-03-08', 0)).toBe(at('2026-03-09T00:00:00-04:00'));
    // The fall-back day is 25 hours long.
    expect(nextResetAt('2026-11-01', 0) - dayStartsAt('2026-11-01', 0)).toBe(25 * 60 * MIN);
  });

  it('follows a timezone change', () => {
    const s = settings();
    const ny = run(null, s, { 'instagram.com': 31 }, at('2026-12-02T20:00:00-05:00'));
    try {
      setTimezone('Asia/Tokyo');
      // 10 AM on Dec 3 in Tokyo: a new day there.
      const tokyo = run(ny, s, {}, at('2026-12-02T20:00:00-05:00'));
      expect(tokyo.day).toBe('2026-12-03');
      expect(tokyo.blocked).toEqual([]);
      expect(tokyo.resetsAt).toBe(at('2026-12-04T00:00:00+09:00'));
    } finally {
      setTimezone('America/New_York');
    }
  });
});
