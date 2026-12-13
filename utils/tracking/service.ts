/**
 * The background side of tracking: listens to browser events, asks the
 * observer which domain is active, advances the tracker and saves the result.
 *
 * Wake-ups, tuned for the Chromium MV3 service worker:
 * - Browser events (tab switch, URL change, window focus, idle state) refresh
 *   immediately.
 * - While a domain is being tracked, a HEARTBEAT_MS interval re-checks the
 *   browser and saves the session. Since Chrome 110 every extension API call
 *   resets the service worker's idle timer, so the heartbeat also keeps the
 *   worker running while the user is actively browsing a tracked site, and the
 *   worker can stop as soon as tracking pauses.
 * - A one-minute alarm is set while tracking, as a fallback that wakes the
 *   background if it was stopped anyway. Firefox's event page does not stay
 *   alive for the heartbeat, so there the alarm is what wakes it; the tracker
 *   credits gaps up to MAX_GAP_MS, so no time is lost, but a crash can lose up
 *   to a minute instead of a few seconds.
 *
 * Restart detection: a flag in `storage.session` (cleared by the browser on
 * restart, and when the extension is reloaded or updated) tells a service
 * worker that merely woke up apart from a fresh start, where the previous
 * session must be closed at its last heartbeat.
 */
import { observeActiveDomain, type BrowserStateApi } from './observe';
import { normalizeTrackingSettings, type TrackingSettings } from './settings';
import { HEARTBEAT_MS, INITIAL_STATE, step, type TrackerState, type UsageDelta } from './tracker';

export const HEARTBEAT_ALARM = 'tracker-heartbeat';
export const ALIVE_KEY = 'tracker.alive';

interface Listenable<F> {
  addListener(callback: F): void;
}

/** The parts of the `browser` API the service uses, injectable for tests. */
export interface TrackingServiceApi extends BrowserStateApi {
  tabs: BrowserStateApi['tabs'] & {
    onActivated: Listenable<() => void>;
    onUpdated: Listenable<(tabId: number, change: { url?: string; audible?: boolean }, tab: { active: boolean }) => void>;
    onRemoved: Listenable<() => void>;
    onReplaced: Listenable<() => void>;
  };
  windows: BrowserStateApi['windows'] & {
    onFocusChanged: Listenable<() => void>;
    onRemoved: Listenable<() => void>;
  };
  idle: BrowserStateApi['idle'] & {
    setDetectionInterval(intervalInSeconds: number): void;
    onStateChanged: Listenable<() => void>;
  };
  alarms: {
    get(name: string): Promise<unknown>;
    create(name: string, info: { periodInMinutes: number }): Promise<void>;
    clear(name: string): Promise<boolean>;
    onAlarm: Listenable<(alarm: { name: string }) => void>;
  };
  runtime: {
    onStartup: Listenable<() => void>;
    onInstalled: Listenable<() => void>;
  };
  storage: {
    session: {
      get(key: string): Promise<Record<string, unknown>>;
      set(items: Record<string, unknown>): Promise<void>;
    };
  };
}

/** Where the tracker state and usage are saved. `commit` must be atomic. */
export interface TrackerStore {
  load(): Promise<TrackerState>;
  commit(state: TrackerState, deltas: UsageDelta[]): Promise<void>;
  /** Deletes all usage and saves `state`, atomically. */
  clear(state: TrackerState): Promise<void>;
}

export interface TrackingServiceDeps {
  api: TrackingServiceApi;
  store: TrackerStore;
  /** Current stored settings (any shape; normalized here). */
  getSettings(): Promise<unknown>;
  /** Calls back with the new value whenever the stored settings change. */
  watchSettings(callback: (value: unknown) => void): void;
  /**
   * Return true to not count time on `domain` right now, such as while
   * Attention Guard blocks it and the user is looking at the overlay.
   */
  isPaused?(domain: string): boolean | Promise<boolean>;
  /** Called after a refresh that saved time for `domains`, such as to check limits. */
  onTracked?(domains: string[]): void;
  now?: () => number;
  onError?: (error: unknown) => void;
}

export class TrackingService {
  private readonly api: TrackingServiceApi;
  private readonly now: () => number;
  private state: TrackerState | null = null;
  private settings: TrackingSettings | null = null;
  /** Whether the next step is the first since a browser or extension restart; null until checked. */
  private freshStart: boolean | null = null;
  /** Whether the fallback alarm is set; null until the first sync. */
  private alarmSet: boolean | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private queue: Promise<void> = Promise.resolve();
  private queued = false;

  constructor(private readonly deps: TrackingServiceDeps) {
    this.api = deps.api;
    this.now = deps.now ?? Date.now;
  }

  /**
   * Registers every listener and runs a first refresh. Call it synchronously
   * when the background script starts, so events that woke the service worker
   * are delivered.
   */
  start(): void {
    const { api } = this;
    const refresh = () => void this.refresh();
    api.tabs.onActivated.addListener(refresh);
    api.tabs.onUpdated.addListener((_tabId, change, tab) => {
      if (tab.active && (change.url !== undefined || change.audible !== undefined)) refresh();
    });
    api.tabs.onRemoved.addListener(refresh);
    api.tabs.onReplaced.addListener(refresh);
    api.windows.onFocusChanged.addListener(refresh);
    // Closing the last window ends the session now instead of at the last heartbeat, if the
    // browser lets the event run before it exits.
    api.windows.onRemoved.addListener(refresh);
    api.idle.onStateChanged.addListener(refresh);
    api.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === HEARTBEAT_ALARM) refresh();
    });
    api.runtime.onStartup.addListener(refresh);
    api.runtime.onInstalled.addListener(refresh);
    this.deps.watchSettings((value) => {
      this.applySettings(value);
      refresh();
    });
    refresh();
  }

  /**
   * Re-checks the browser and advances the tracker. Calls are serialized, and
   * calls made while one is already waiting share it.
   */
  refresh(): Promise<void> {
    if (this.queued) return this.queue;
    this.queued = true;
    this.queue = this.queue.then(async () => {
      this.queued = false;
      try {
        await this.run();
      } catch (error) {
        this.deps.onError?.(error);
      }
    });
    return this.queue;
  }

  /**
   * Deletes all recorded usage, including the open session's unsaved time, then
   * starts counting again from now. Runs between refreshes, so a refresh in
   * flight cannot write old time back. Rejects if the data could not be deleted.
   *
   * `beforeClear` runs in the same slot, right before the delete, while the
   * stored usage still matches what the tracker has counted (such as to keep
   * today's time for Attention Guard). If it rejects, nothing is deleted.
   */
  async clearData(beforeClear?: () => Promise<void>): Promise<void> {
    const task = this.queue.then(async () => {
      await beforeClear?.();
      await this.deps.store.clear(INITIAL_STATE);
      this.state = INITIAL_STATE;
    });
    this.queue = task.catch(() => undefined);
    await task;
    await this.refresh();
  }

  /** Resolves once every queued refresh has finished. */
  async settled(): Promise<void> {
    let current: Promise<void>;
    do {
      current = this.queue;
      await current;
    } while (current !== this.queue);
  }

  /** Stops the heartbeat. For tests; the background never stops the service. */
  stop(): void {
    if (this.heartbeat) clearInterval(this.heartbeat);
    this.heartbeat = null;
  }

  private async run(): Promise<void> {
    const settings = this.settings ?? this.applySettings(await this.deps.getSettings());
    this.state ??= await this.deps.store.load();
    this.freshStart ??= await this.detectFreshStart();

    let seen = await observeActiveDomain(this.api, settings);
    if (seen !== null && (await this.deps.isPaused?.(seen.domain))) seen = null;
    const result = step(this.state, {
      now: this.now(),
      domain: seen?.domain ?? null,
      idle: seen?.idle ?? false,
      freshStart: this.freshStart,
    });
    if (result.changed) await this.deps.store.commit(result.state, result.deltas);
    this.state = result.state;
    this.freshStart = false;

    if (result.changed && this.deps.onTracked) {
      // Only active time counts toward limits, so idle time alone needs no check.
      const domains = new Set(result.deltas.filter((d) => d.ms > 0 || d.visits > 0).map((d) => d.domain));
      const open = result.state.session;
      if (open && !open.idle) domains.add(open.domain);
      if (domains.size > 0) this.deps.onTracked([...domains]);
    }

    const open = result.state.session;
    await this.syncWakeups(open === null ? 'off' : open.idle ? 'idle' : 'active');
  }

  private applySettings(value: unknown): TrackingSettings {
    const settings = normalizeTrackingSettings(value);
    this.settings = settings;
    try {
      this.api.idle.setDetectionInterval(settings.idleThresholdSeconds);
    } catch (error) {
      this.deps.onError?.(error);
    }
    return settings;
  }

  /** True when the browser or extension started since the flag was last set. */
  private async detectFreshStart(): Promise<boolean> {
    try {
      const stored = await this.api.storage.session.get(ALIVE_KEY);
      if (stored[ALIVE_KEY] === true) return false;
      await this.api.storage.session.set({ [ALIVE_KEY]: true });
      return true;
    } catch {
      // No session storage: rely on the tracker's MAX_GAP_MS check alone.
      return false;
    }
  }

  /**
   * Runs the heartbeat while active time is being tracked, and the fallback
   * alarm while any time is. Idle time needs no heartbeat: the idle state event
   * wakes the background when the user is back, and the alarm saves the idle
   * run each minute in between, so a long idle spell does not keep the service
   * worker running.
   */
  private async syncWakeups(mode: 'off' | 'idle' | 'active'): Promise<void> {
    const tracking = mode !== 'off';
    if (mode === 'active' && !this.heartbeat) {
      this.heartbeat = setInterval(() => void this.refresh(), HEARTBEAT_MS);
    } else if (mode !== 'active' && this.heartbeat) {
      clearInterval(this.heartbeat);
      this.heartbeat = null;
    }

    if (this.alarmSet === tracking) return;
    if (tracking) {
      // Creating an alarm that exists restarts its period, so only create a missing one.
      if (!(await this.api.alarms.get(HEARTBEAT_ALARM))) {
        await this.api.alarms.create(HEARTBEAT_ALARM, { periodInMinutes: 1 });
      }
    } else {
      await this.api.alarms.clear(HEARTBEAT_ALARM);
    }
    this.alarmSet = tracking;
  }
}
