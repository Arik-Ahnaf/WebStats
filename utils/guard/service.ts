/**
 * The background side of Attention Guard. It keeps today's `GuardState` in
 * `browser.storage.local`, where the guard content script on every page reads
 * it: a page whose site is in `blocked` shows the overlay at once, and open
 * pages show or hide it as the state changes.
 *
 * When it re-evaluates:
 * - After the tracker counts time on a site that can still use up one of
 *   today's limits (every heartbeat while browsing it), so a limit runs out
 *   within a few seconds of the time being spent.
 * - When the guard settings change (on/off and mode apply at once; limit
 *   edits wait for the next day).
 * - At the daily reset, through an alarm, and when the browser starts.
 *
 * It also answers the overlay's buttons: Light mode's close button dismisses
 * the block until the reset, and Exit closes the tab.
 */
import { normalizeGuardSettings, type GuardSettings } from '../settings/guard';
import { limitRules, type LimitRule } from '../limits';
import { canExhaust, dismissBlock, evaluateGuard, isDomainBlocked, todaysLimits, todaysRules } from './evaluate';
import { restoreGuardState, type GuardFont, type GuardMessage, type GuardState } from './state';

export const GUARD_RESET_ALARM = 'guard-reset';

interface Listenable<F> {
  addListener(callback: F): void;
}

export interface GuardMessageSender {
  tab?: { id?: number; windowId?: number; url?: string };
  /** Set for messages from a page's subframes; the overlay only runs in the top frame. */
  frameId?: number;
}

/** The parts of the `browser` API the service uses, injectable for tests. */
export interface GuardServiceApi {
  alarms: {
    create(name: string, info: { when: number }): Promise<void> | void;
    onAlarm: Listenable<(alarm: { name: string }) => void>;
  };
  tabs: {
    query(query: { windowId: number }): Promise<unknown[]>;
    create(properties: { windowId?: number; active?: boolean }): Promise<unknown>;
    remove(tabId: number): Promise<void>;
  };
  runtime: {
    onStartup: Listenable<() => void>;
    onInstalled: Listenable<() => void>;
    onMessage: Listenable<
      (message: unknown, sender: GuardMessageSender, sendResponse: (response: unknown) => void) => boolean | void
    >;
  };
}

/** Where the day's state is saved: `browser.storage.local`, which the content script reads. */
export interface GuardStore {
  load(): Promise<unknown>;
  save(state: GuardState): Promise<void>;
}

export interface GuardServiceDeps {
  api: GuardServiceApi;
  store: GuardStore;
  /** Current stored guard settings (any shape; normalized here). */
  getSettings(): Promise<unknown>;
  /** Calls back with the new value whenever the stored guard settings change. */
  watchSettings(callback: (value: unknown) => void): void;
  /** Time spent on stats day `day` per registrable domain, in ms, including the open session. */
  readUsage(day: string, resetHour: number): Promise<ReadonlyMap<string, number>>;
  /** The overlay's font files, for `guard:fonts`. */
  loadFonts?(): Promise<GuardFont[]>;
  /** Hour the day starts at, 0–23. */
  resetHour: number;
  now?: () => number;
  onError?: (error: unknown) => void;
}

export class GuardService {
  private readonly api: GuardServiceApi;
  private readonly now: () => number;
  private settings: GuardSettings | null = null;
  /** Today's state; undefined until loaded from the store. */
  private state: GuardState | null | undefined = undefined;
  /** Today's rules, cached because the tracker asks about them every few seconds. */
  private rules: { limits: GuardState['limits']; settings: GuardSettings | null; rules: LimitRule[] } | null = null;
  private alarmAt: number | null = null;
  private queue: Promise<void> = Promise.resolve();
  private queued = false;

  constructor(private readonly deps: GuardServiceDeps) {
    this.api = deps.api;
    this.now = deps.now ?? Date.now;
  }

  /** Registers every listener and evaluates once. Call it synchronously when the background starts. */
  start(): void {
    const { api } = this;
    const refresh = () => void this.refresh();
    api.alarms.onAlarm.addListener((alarm) => {
      if (alarm.name === GUARD_RESET_ALARM) refresh();
    });
    api.runtime.onStartup.addListener(refresh);
    api.runtime.onInstalled.addListener(refresh);
    api.runtime.onMessage.addListener((message, sender, sendResponse) => {
      const reply = this.handleMessage(message, sender);
      if (!reply) return false;
      reply.then(sendResponse, (error: unknown) => {
        this.deps.onError?.(error);
        sendResponse({ ok: false });
      });
      // Keeps the channel open for the async reply (Chromium does not use a returned promise).
      return true;
    });
    this.deps.watchSettings((value) => {
      this.settings = normalizeGuardSettings(value);
      refresh();
    });
    refresh();
  }

  /** Re-evaluates the guard. Calls are serialized, and calls made while one is waiting share it. */
  refresh(): Promise<void> {
    if (this.queued) return this.queue;
    this.queued = true;
    return this.enqueue(async () => {
      this.queued = false;
      await this.evaluate();
    });
  }

  /** Resolves once every queued task has finished. */
  async settled(): Promise<void> {
    let current: Promise<void>;
    do {
      current = this.queue;
      await current;
    } while (current !== this.queue);
  }

  /**
   * Called by the tracker after it counted time on `domains`. Re-evaluates
   * only when that time can use up a limit, or when a new day has begun.
   */
  noteTracked(domains: readonly string[]): void {
    const state = this.state;
    if (state === undefined || state === null || this.now() >= state.resetsAt) {
      void this.refresh();
      return;
    }
    const rules = this.rulesFor(state, this.settings);
    if (domains.some((d) => canExhaust(rules, state.exhausted, d))) void this.refresh();
  }

  /** True while the guard blocks `domain` (a registrable domain), so its time should not be counted. */
  async isBlocked(domain: string): Promise<boolean> {
    if (this.state === undefined) await this.enqueue(() => this.load());
    return isDomainBlocked(this.state ?? null, domain, this.now());
  }

  private enqueue(task: () => Promise<void>): Promise<void> {
    this.queue = this.queue.then(async () => {
      try {
        await task();
      } catch (error) {
        this.deps.onError?.(error);
      }
    });
    return this.queue;
  }

  private async load(): Promise<void> {
    if (this.state !== undefined) return;
    this.state = restoreGuardState(await this.deps.store.load());
  }

  private rulesFor(state: GuardState, settings: GuardSettings | null): LimitRule[] {
    if (this.rules?.limits !== state.limits || this.rules.settings !== settings) {
      // Before the settings are read, today's copy of the limits is the best guess.
      const rules = settings ? todaysRules(state.limits, settings) : limitRules(state.limits);
      this.rules = { limits: state.limits, settings, rules };
    }
    return this.rules.rules;
  }

  private async evaluate(): Promise<void> {
    const settings = this.settings ?? (this.settings = normalizeGuardSettings(await this.deps.getSettings()));
    await this.load();
    const prev = this.state ?? null;
    const now = this.now();
    const { resetHour } = this.deps;

    // Usage only matters while some limit can still run out.
    const { day, limits, carried } = todaysLimits(prev, now, resetHour, settings);
    const exhausted = carried && prev ? prev.exhausted : [];
    const pending = todaysRules(limits, settings).some((r) => !exhausted.includes(r.key));
    const usage = pending ? await this.deps.readUsage(day, resetHour) : new Map<string, number>();

    const next = evaluateGuard(prev, { now, resetHour, settings, usage });
    if (!prev || JSON.stringify(prev) !== JSON.stringify(next)) {
      await this.deps.store.save(next);
      this.state = next;
    }
    if (this.alarmAt !== next.resetsAt) {
      // Replaces the alarm if it exists. Fires on wake if the computer slept through the reset.
      await this.api.alarms.create(GUARD_RESET_ALARM, { when: next.resetsAt });
      this.alarmAt = next.resetsAt;
    }
  }

  private handleMessage(message: unknown, sender: GuardMessageSender): Promise<unknown> | null {
    if (!message || typeof message !== 'object') return null;
    const msg = message as GuardMessage;
    switch (msg.type) {
      case 'guard:dismiss':
        return typeof msg.key === 'string' ? this.dismiss(msg.key, sender) : null;
      case 'guard:exit':
        return this.exit(sender);
      case 'guard:fonts':
        return this.deps.loadFonts ? this.deps.loadFonts().then((fonts) => ({ fonts })) : Promise.resolve({ fonts: [] });
      default:
        return null;
    }
  }

  private async dismiss(key: string, sender: GuardMessageSender): Promise<{ ok: boolean }> {
    const hostname = hostnameOf(sender.tab?.url);
    if (!hostname || sender.frameId) return { ok: false };
    let ok = false;
    await this.enqueue(async () => {
      await this.load();
      const next = dismissBlock(this.state ?? null, key, hostname, this.now());
      if (!next) return;
      await this.deps.store.save(next);
      this.state = next;
      ok = true;
    });
    return { ok };
  }

  /** Closes the sender's tab, opening a new tab first if it is the window's last one so the window stays. */
  private async exit(sender: GuardMessageSender): Promise<{ ok: boolean }> {
    const tab = sender.tab;
    if (tab?.id === undefined || sender.frameId) return { ok: false };
    if (tab.windowId !== undefined) {
      const tabs = await this.api.tabs.query({ windowId: tab.windowId });
      if (tabs.length <= 1) await this.api.tabs.create({ windowId: tab.windowId, active: true });
    }
    await this.api.tabs.remove(tab.id);
    return { ok: true };
  }
}

function hostnameOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname || null;
  } catch {
    return null;
  }
}
