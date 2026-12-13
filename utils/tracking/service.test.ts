import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ALIVE_KEY, HEARTBEAT_ALARM, TrackingService, type TrackerStore, type TrackingServiceApi } from './service';
import { useTimezone } from './test-timezone';
import { HEARTBEAT_MS, INITIAL_STATE, unflushedUsage, type TrackerState, type UsageDelta } from './tracker';
import { clearUsage, commitTracker, loadTrackerState, openUsageDb, readUsageForDays } from './usage-db';

const SEC = 1000;
const MIN = 60 * SEC;
const T0 = Date.parse('2026-12-02T10:00:00-05:00');

function emitter<F extends (...args: never[]) => void>() {
  const listeners: F[] = [];
  return {
    addListener: (cb: F) => void listeners.push(cb),
    fire: (...args: Parameters<F>) => listeners.forEach((cb) => cb(...args)),
  };
}

function fakeBrowser() {
  const world = {
    focused: true,
    tab: { url: 'https://www.youtube.com/watch?v=1', audible: false, incognito: false },
    idle: 'active' as 'active' | 'idle' | 'locked',
    session: {} as Record<string, unknown>,
    alarms: new Set<string>(),
  };
  const events = {
    activated: emitter<() => void>(),
    updated: emitter<(tabId: number, change: { url?: string; audible?: boolean }, tab: { active: boolean }) => void>(),
    removed: emitter<() => void>(),
    replaced: emitter<() => void>(),
    focus: emitter<() => void>(),
    windowRemoved: emitter<() => void>(),
    idle: emitter<() => void>(),
    alarm: emitter<(alarm: { name: string }) => void>(),
    startup: emitter<() => void>(),
    installed: emitter<() => void>(),
  };
  const api: TrackingServiceApi = {
    windows: {
      getLastFocused: async () => ({ id: 1, focused: world.focused, incognito: false }),
      onFocusChanged: events.focus,
      onRemoved: events.windowRemoved,
    },
    tabs: {
      query: async () => [world.tab],
      onActivated: events.activated,
      onUpdated: events.updated,
      onRemoved: events.removed,
      onReplaced: events.replaced,
    },
    idle: {
      queryState: async () => world.idle,
      setDetectionInterval: vi.fn(),
      onStateChanged: events.idle,
    },
    alarms: {
      get: async (name) => (world.alarms.has(name) ? { name } : undefined),
      create: vi.fn(async (name: string) => void world.alarms.add(name)),
      clear: vi.fn(async (name: string) => world.alarms.delete(name)),
      onAlarm: events.alarm,
    },
    runtime: { onStartup: events.startup, onInstalled: events.installed },
    storage: {
      session: {
        get: async (key) => (key in world.session ? { [key]: world.session[key] } : {}),
        set: async (items) => void Object.assign(world.session, items),
      },
    },
  };
  return { api, world, events };
}

function memoryStore(initial: TrackerState = INITIAL_STATE) {
  let saved = structuredClone(initial);
  const usage: UsageDelta[] = [];
  const store = {
    load: vi.fn(async () => structuredClone(saved)),
    commit: vi.fn(async (state: TrackerState, deltas: UsageDelta[]) => {
      saved = structuredClone(state);
      usage.push(...deltas);
    }),
    clear: vi.fn(async (state: TrackerState) => {
      saved = structuredClone(state);
      usage.length = 0;
    }),
  } satisfies TrackerStore;
  return {
    store,
    get saved() {
      return saved;
    },
    /** Saved plus unflushed time per domain. */
    totals() {
      const out: Record<string, { ms: number; visits: number }> = {};
      for (const d of [...usage, ...unflushedUsage(saved)]) {
        const t = (out[d.domain] ??= { ms: 0, visits: 0 });
        t.ms += d.ms;
        t.visits += d.visits;
      }
      return out;
    },
    /** Saved plus unflushed idle time per domain. */
    idleTotals() {
      const out: Record<string, number> = {};
      for (const d of [...usage, ...unflushedUsage(saved)]) out[d.domain] = (out[d.domain] ?? 0) + d.idleMs;
      return out;
    },
  };
}

describe('TrackingService', () => {
  useTimezone('America/New_York');

  let browser: ReturnType<typeof fakeBrowser>;
  let memory: ReturnType<typeof memoryStore>;
  let settings: unknown;
  let settingsListener: (value: unknown) => void;
  let service: TrackingService;
  let errors: unknown[];

  function startService(
    store: TrackerStore = memory.store,
    hooks: Pick<ConstructorParameters<typeof TrackingService>[0], 'isPaused' | 'onTracked'> = {},
  ) {
    service = new TrackingService({
      api: browser.api,
      store,
      getSettings: async () => settings,
      watchSettings: (cb) => {
        settingsListener = cb;
      },
      ...hooks,
      onError: (error) => errors.push(error),
    });
    service.start();
    return service.settled();
  }

  /** Lets time pass heartbeat by heartbeat, as the running service worker would. */
  async function advance(ms: number) {
    for (let elapsed = 0; elapsed < ms; elapsed += HEARTBEAT_MS) {
      vi.advanceTimersByTime(Math.min(HEARTBEAT_MS, ms - elapsed));
      await service.settled();
    }
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'], now: T0 });
    browser = fakeBrowser();
    memory = memoryStore();
    settings = undefined; // nothing stored yet: defaults
    errors = [];
  });

  afterEach(() => {
    service.stop();
    vi.useRealTimers();
    expect(errors).toEqual([]);
  });

  it('tracks the active tab and saves a heartbeat while browsing', async () => {
    await startService();
    expect(browser.api.idle.setDetectionInterval).toHaveBeenCalledWith(60);
    expect(memory.saved.session).toMatchObject({ domain: 'youtube.com', startedAt: T0 });
    expect(browser.api.alarms.create).toHaveBeenCalledWith(HEARTBEAT_ALARM, { periodInMinutes: 1 });

    await advance(30 * SEC);
    expect(memory.saved.session?.lastSeenAt).toBe(T0 + 30 * SEC);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 30 * SEC, visits: 1 } });
  });

  it('switches domains on tab activation and active-tab URL changes only', async () => {
    await startService();
    await advance(10 * SEC);

    browser.world.tab = { ...browser.world.tab, url: 'https://github.com/' };
    browser.events.activated.fire();
    await service.settled();
    expect(memory.saved.session?.domain).toBe('github.com');
    await advance(5 * SEC);

    // A background tab navigating is ignored.
    browser.world.tab = { ...browser.world.tab, url: 'https://reddit.com/' };
    browser.events.updated.fire(5, { url: 'https://reddit.com/' }, { active: false });
    await service.settled();
    expect(memory.saved.session?.domain).toBe('github.com');

    browser.events.updated.fire(5, { url: 'https://reddit.com/' }, { active: true });
    await service.settled();
    expect(memory.saved.session?.domain).toBe('reddit.com');
    expect(memory.totals()).toEqual({
      'youtube.com': { ms: 10 * SEC, visits: 1 },
      'github.com': { ms: 5 * SEC, visits: 1 },
    });
  });

  it('clears recorded usage, including the open session, and counts again from now', async () => {
    await startService();
    await advance(2 * MIN + 20 * SEC);
    expect(memory.totals()['youtube.com']?.ms).toBe(2 * MIN + 20 * SEC);

    await service.clearData();
    expect(memory.store.clear).toHaveBeenCalledTimes(1);
    expect(memory.saved.session).toMatchObject({ domain: 'youtube.com', startedAt: T0 + 2 * MIN + 20 * SEC });

    await advance(10 * SEC);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 10 * SEC, visits: 1 } });
  });

  it('rejects clearData and keeps tracking when the data cannot be deleted', async () => {
    await startService();
    await advance(10 * SEC);
    memory.store.clear.mockRejectedValueOnce(new Error('locked'));

    const before = vi.fn(async () => {
      // Runs before the delete, with the old usage still saved.
      expect(memory.totals()['youtube.com']?.ms).toBe(10 * SEC);
    });
    await expect(service.clearData(before)).rejects.toThrow('locked');
    expect(before).toHaveBeenCalledTimes(1);
    await advance(5 * SEC);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 15 * SEC, visits: 1 } });
  });

  it('stops counting, the heartbeat and the alarm when the window loses focus', async () => {
    await startService();
    await advance(20 * SEC);

    browser.world.focused = false;
    browser.events.focus.fire();
    await service.settled();
    expect(memory.saved.session).toBeNull();
    expect(browser.api.alarms.clear).toHaveBeenCalledWith(HEARTBEAT_ALARM);
    expect(browser.world.alarms.size).toBe(0);

    const commits = memory.store.commit.mock.calls.length;
    await advance(MIN);
    expect(memory.store.commit.mock.calls.length).toBe(commits);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 20 * SEC, visits: 1 } });

    browser.world.focused = true;
    browser.events.focus.fire();
    await service.settled();
    await advance(10 * SEC);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 30 * SEC, visits: 1 } });
  });

  it('counts idle time apart while idle, resumes on activity, and keeps counting audible tabs', async () => {
    await startService();
    await advance(10 * SEC);

    browser.world.idle = 'idle';
    browser.events.idle.fire();
    await service.settled();
    expect(memory.saved.session).toMatchObject({ domain: 'youtube.com', idle: true });
    // No heartbeat while idle: only the fallback alarm stays set.
    const commits = memory.store.commit.mock.calls.length;
    await advance(30 * SEC);
    expect(memory.store.commit.mock.calls.length).toBe(commits);
    expect(browser.world.alarms.has(HEARTBEAT_ALARM)).toBe(true);
    // The fallback alarm wakes the background and saves the idle run.
    browser.events.alarm.fire({ name: HEARTBEAT_ALARM });
    await service.settled();
    expect(memory.idleTotals()).toEqual({ 'youtube.com': 30 * SEC });

    browser.world.tab = { ...browser.world.tab, audible: true };
    browser.events.updated.fire(1, { audible: true }, { active: true });
    await service.settled();
    expect(memory.saved.session?.domain).toBe('youtube.com');
    await advance(10 * SEC);

    browser.world.idle = 'locked';
    browser.events.idle.fire();
    await service.settled();
    expect(memory.saved.session).toBeNull();

    await advance(MIN);
    browser.world.idle = 'active';
    browser.events.idle.fire();
    await service.settled();
    await advance(5 * SEC);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 25 * SEC, visits: 1 } });
    // Locked time is neither active nor idle.
    expect(memory.idleTotals()).toEqual({ 'youtube.com': 30 * SEC });
  });

  it('does not check limits for idle time alone', async () => {
    const onTracked = vi.fn();
    await startService(memory.store, { onTracked });
    browser.world.idle = 'idle';
    browser.events.idle.fire();
    await service.settled();
    onTracked.mockClear();
    vi.setSystemTime(T0 + 60 * SEC);
    browser.events.alarm.fire({ name: HEARTBEAT_ALARM });
    await service.settled();
    expect(memory.idleTotals()['youtube.com']).toBe(60 * SEC);
    expect(onTracked).not.toHaveBeenCalled();
  });

  it('applies settings changes right away', async () => {
    await startService();
    await advance(10 * SEC);

    settingsListener({ enabled: false });
    await service.settled();
    expect(memory.saved.session).toBeNull();

    settingsListener({ excludedSites: ['youtube.com'] });
    await service.settled();
    expect(memory.saved.session).toBeNull();

    settingsListener({ idleThresholdSeconds: 120 });
    await service.settled();
    expect(browser.api.idle.setDetectionInterval).toHaveBeenLastCalledWith(120);
    expect(memory.saved.session?.domain).toBe('youtube.com');
  });

  it('closes a session left open by a browser restart at its last heartbeat', async () => {
    memory = memoryStore({
      version: 1,
      session: { domain: 'youtube.com', startedAt: T0 - MIN, flushedUntil: T0 - MIN, lastSeenAt: T0 - 30 * SEC, visit: 'counted' },
      lastRun: null,
    });
    browser.world.tab = { ...browser.world.tab, url: 'https://github.com/' };
    await startService(); // storage.session is empty: the browser restarted

    // Only the time up to the last heartbeat counts; the restart gap does not.
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 30 * SEC, visits: 0 } });
    expect(memory.saved.session).toMatchObject({ domain: 'github.com', startedAt: T0 });
    expect(browser.world.session[ALIVE_KEY]).toBe(true);
  });

  it('continues the session when only the service worker was restarted', async () => {
    memory = memoryStore({
      version: 1,
      session: { domain: 'youtube.com', startedAt: T0 - MIN, flushedUntil: T0 - MIN, lastSeenAt: T0 - 30 * SEC, visit: 'counted' },
      lastRun: null,
    });
    browser.world.session[ALIVE_KEY] = true;
    await startService();

    expect(memory.saved.session).toMatchObject({ domain: 'youtube.com', startedAt: T0 - MIN, lastSeenAt: T0 });
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: MIN, visits: 0 } });
  });

  it('refreshes on its fallback alarm only', async () => {
    await startService();
    const runs = memory.store.commit.mock.calls.length;
    browser.events.alarm.fire({ name: 'something-else' });
    await service.settled();
    expect(memory.store.commit.mock.calls.length).toBe(runs);
    browser.events.alarm.fire({ name: HEARTBEAT_ALARM });
    await service.settled();
    expect(memory.store.commit.mock.calls.length).toBe(runs + 1);
  });

  it('keeps the time from a failed save and retries on the next refresh', async () => {
    await startService();
    await advance(55 * SEC);
    memory.store.commit.mockRejectedValueOnce(new Error('disk full'));
    await advance(5 * SEC); // this flush fails
    expect(errors).toHaveLength(1);
    errors.length = 0;
    await advance(5 * SEC);
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 65 * SEC, visits: 1 } });
  });

  it('saves usage to IndexedDB that pages can read back live', async () => {
    const db = await openUsageDb('service-test');
    try {
      await startService({
        load: () => loadTrackerState(db),
        commit: (state, deltas) => commitTracker(db, state, deltas),
        clear: (state) => clearUsage(db, state),
      });
      await advance(2 * MIN + 30 * SEC);

      const live = await readUsageForDays(db, '2026-12-02', '2026-12-02', 0);
      expect(live.reduce((sum, r) => sum + r.ms, 0)).toBe(2 * MIN + 30 * SEC);
      expect(live.reduce((sum, r) => sum + r.visits, 0)).toBe(1);

      browser.world.tab = { ...browser.world.tab, url: 'chrome://newtab/' };
      browser.events.activated.fire();
      await service.settled();
      expect((await loadTrackerState(db)).session).toBeNull();
      const stored = await readUsageForDays(db, '2026-12-02', '2026-12-02', 0);
      expect(stored).toEqual([
        { date: '2026-12-02', hour: 10, domain: 'youtube.com', ms: 2 * MIN + 30 * SEC, idleMs: 0, visits: 1, statsDate: '2026-12-02' },
      ]);
    } finally {
      db.close();
    }
  });

  it('does not count a site while Attention Guard blocks it, and reports tracked time', async () => {
    const blocked = new Set<string>();
    const tracked: string[][] = [];
    await startService(memory.store, {
      isPaused: async (domain) => blocked.has(domain),
      onTracked: (domains) => tracked.push(domains),
    });
    await advance(20 * SEC);
    expect(tracked.at(-1)).toEqual(['youtube.com']);

    // The limit runs out: the overlay is up, so the time on the page is not the site's.
    blocked.add('youtube.com');
    await advance(40 * SEC);
    expect(memory.saved.session).toBeNull();
    expect(memory.totals()).toEqual({ 'youtube.com': { ms: 25 * SEC, visits: 1 } });

    // Dismissed: counting resumes.
    blocked.clear();
    tracked.length = 0;
    browser.events.activated.fire();
    await service.settled();
    await advance(10 * SEC);
    expect(memory.totals()['youtube.com']?.ms).toBe(35 * SEC);
    expect(tracked.every((d) => d.includes('youtube.com'))).toBe(true);
  });

});
