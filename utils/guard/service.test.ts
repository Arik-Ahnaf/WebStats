import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { GuardSettings } from '../settings/guard';
import { useTimezone } from '../tracking/test-timezone';
import { GUARD_RESET_ALARM, GuardService, type GuardMessageSender, type GuardServiceApi } from './service';
import { restoreGuardState, type GuardState } from './state';

const MIN = 60_000;
const T0 = Date.parse('2026-12-02T12:00:00-05:00');
const MIDNIGHT = Date.parse('2026-12-03T00:00:00-05:00');

function emitter<F extends (...args: never[]) => unknown>() {
  const listeners: F[] = [];
  return {
    addListener: (cb: F) => void listeners.push(cb),
    fire: (...args: Parameters<F>) => listeners.map((cb) => cb(...args)),
  };
}

type MessageListener = (message: unknown, sender: GuardMessageSender, sendResponse: (r: unknown) => void) => boolean | void;

function fakeWorld() {
  const world = {
    now: T0,
    stored: undefined as unknown,
    saves: 0,
    settings: {
      enabled: true,
      mode: 'light',
      sharedLimitsEnabled: true,
      groups: [{ id: 'video', name: 'Video', minutes: 60, enabled: true }],
      sites: [
        { domain: 'instagram.com', minutes: 30, groupId: null },
        { domain: 'youtube.com', minutes: null, groupId: 'video' },
      ],
    } as GuardSettings,
    usage: new Map<string, number>(),
    tabs: [{ id: 1, windowId: 9 }, { id: 2, windowId: 9 }],
    alarms: new Map<string, number>(),
  };
  const events = {
    alarm: emitter<(alarm: { name: string }) => void>(),
    startup: emitter<() => void>(),
    installed: emitter<() => void>(),
    message: emitter<MessageListener>(),
  };
  let settingsListener: (value: unknown) => void = () => undefined;
  const api: GuardServiceApi = {
    alarms: {
      create: vi.fn((name: string, info: { when: number }) => void world.alarms.set(name, info.when)),
      onAlarm: events.alarm,
    },
    tabs: {
      query: vi.fn(async (q: { windowId: number }) => world.tabs.filter((t) => t.windowId === q.windowId)),
      create: vi.fn(async (p: { windowId?: number }) => {
        const tab = { id: 100 + world.tabs.length, windowId: p.windowId ?? 0 };
        world.tabs.push(tab);
        return tab;
      }),
      remove: vi.fn(async (id: number) => void (world.tabs = world.tabs.filter((t) => t.id !== id))),
    },
    runtime: { onStartup: events.startup, onInstalled: events.installed, onMessage: events.message },
  };
  const readUsage = vi.fn(async () => world.usage);
  const create = () =>
    new GuardService({
      api,
      store: {
        load: async () => structuredClone(world.stored),
        save: async (state) => {
          world.saves++;
          world.stored = structuredClone(state);
        },
      },
      getSettings: async () => structuredClone(world.settings),
      watchSettings: (cb) => {
        settingsListener = cb;
      },
      readUsage,
      loadFonts: async () => [{ weight: '800', data: 'AAAA' }],
      resetHour: 0,
      now: () => world.now,
    });
  return {
    world,
    events,
    api,
    readUsage,
    create,
    changeSettings(patch: Partial<GuardSettings>) {
      world.settings = { ...world.settings, ...patch };
      settingsListener(structuredClone(world.settings));
    },
    saved: () => restoreGuardState(world.stored) as GuardState,
    /** Sends a message the way the content script does and returns the reply. */
    send(message: unknown, sender: GuardMessageSender): Promise<unknown> {
      return new Promise((resolve) => {
        const handled = events.message.fire(message, sender, resolve);
        if (!handled.includes(true)) resolve(undefined);
      });
    },
  };
}

const minutes = (entries: Record<string, number>) =>
  new Map(Object.entries(entries).map(([domain, m]) => [domain, m * MIN]));

describe('GuardService', () => {
  useTimezone('America/New_York');
  let f: ReturnType<typeof fakeWorld>;
  let guard: GuardService;

  beforeEach(async () => {
    f = fakeWorld();
    guard = f.create();
    guard.start();
    await guard.settled();
  });

  it("saves today's state on start and sets the reset alarm", () => {
    expect(f.saved().day).toBe('2026-12-02');
    expect(f.saved().blocked).toEqual([]);
    expect(f.world.alarms.get(GUARD_RESET_ALARM)).toBe(MIDNIGHT);
  });

  it('blocks a site within one tracker step of its limit running out', async () => {
    f.world.usage = minutes({ 'instagram.com': 30 });
    guard.noteTracked(['instagram.com']);
    await guard.settled();
    expect(f.saved().blocked).toEqual([{ domain: 'instagram.com', key: 'site:instagram.com' }]);
    expect(await guard.isBlocked('instagram.com')).toBe(true);
    expect(await guard.isBlocked('youtube.com')).toBe(false);
  });

  it('only reads usage for time that can use up a limit', async () => {
    f.readUsage.mockClear();
    guard.noteTracked(['example.com']);
    await guard.settled();
    expect(f.readUsage).not.toHaveBeenCalled();

    f.world.usage = minutes({ 'instagram.com': 31 });
    guard.noteTracked(['instagram.com']);
    await guard.settled();
    expect(f.readUsage).toHaveBeenCalledTimes(1);
    // Used up already: no more reads for it.
    guard.noteTracked(['instagram.com']);
    await guard.settled();
    expect(f.readUsage).toHaveBeenCalledTimes(1);
  });

  it('does not rewrite storage when nothing changed', async () => {
    const saves = f.world.saves;
    await guard.refresh();
    await guard.refresh();
    expect(f.world.saves).toBe(saves);
  });

  it('applies mode and on/off changes at once', async () => {
    f.world.usage = minutes({ 'instagram.com': 31 });
    f.changeSettings({ mode: 'aggressive' });
    await guard.settled();
    expect(f.saved().mode).toBe('aggressive');
    expect(f.saved().blocked).toHaveLength(1);
    f.changeSettings({ enabled: false });
    await guard.settled();
    expect(f.saved().blocked).toEqual([]);
  });

  it('lifts every block at the daily reset', async () => {
    f.world.usage = minutes({ 'instagram.com': 31 });
    await guard.refresh();
    expect(f.saved().blocked).toHaveLength(1);

    f.world.now = MIDNIGHT;
    f.world.usage = new Map();
    f.events.alarm.fire({ name: GUARD_RESET_ALARM });
    await guard.settled();
    expect(f.saved().day).toBe('2026-12-03');
    expect(f.saved().blocked).toEqual([]);
    expect(f.world.alarms.get(GUARD_RESET_ALARM)).toBe(Date.parse('2026-12-04T00:00:00-05:00'));
  });

  it('keeps blocks and dismissals across a browser restart', async () => {
    f.world.usage = minutes({ 'instagram.com': 31, 'youtube.com': 61 });
    await guard.refresh();
    await f.send({ type: 'guard:dismiss', key: 'site:instagram.com' }, { tab: { id: 1, url: 'https://www.instagram.com/' } });

    // A new background, as after a restart, with usage not read yet.
    f.world.usage = new Map();
    const restarted = f.create();
    expect(await restarted.isBlocked('youtube.com')).toBe(true);
    restarted.start();
    await restarted.settled();
    expect(f.saved().dismissed).toEqual(['site:instagram.com']);
    expect(f.saved().blocked).toEqual([{ domain: 'youtube.com', key: 'group:video' }]);
  });

  it('waits until tomorrow to loosen a limit', async () => {
    f.world.usage = minutes({ 'instagram.com': 31 });
    f.changeSettings({ sites: [{ domain: 'instagram.com', minutes: 240, groupId: null }] });
    await guard.settled();
    expect(f.saved().blocked).toHaveLength(1);

    f.world.now = MIDNIGHT + 60 * MIN;
    await guard.refresh();
    expect(f.saved().blocked).toEqual([]);
    expect(f.saved().limits.sites).toEqual([{ domain: 'instagram.com', minutes: 240, groupId: null }]);
  });

  describe('messages', () => {
    beforeEach(async () => {
      f.world.usage = minutes({ 'instagram.com': 31 });
      await guard.refresh();
    });

    it('dismisses a Light block for the rest of the day', async () => {
      const reply = await f.send(
        { type: 'guard:dismiss', key: 'site:instagram.com' },
        { tab: { id: 1, url: 'https://www.instagram.com/reels' }, frameId: 0 },
      );
      expect(reply).toEqual({ ok: true });
      expect(f.saved().blocked).toEqual([]);
      expect(f.saved().dismissed).toEqual(['site:instagram.com']);
      // More time on it does not bring the block back.
      f.world.usage = minutes({ 'instagram.com': 90 });
      await guard.refresh();
      expect(f.saved().blocked).toEqual([]);
    });

    it('refuses to dismiss in Aggressive mode, from another site, or from a frame', async () => {
      const tab = { id: 1, url: 'https://instagram.com/' };
      expect(await f.send({ type: 'guard:dismiss', key: 'site:instagram.com' }, { tab: { ...tab, url: 'https://evil.com/' } })).toEqual({ ok: false });
      expect(await f.send({ type: 'guard:dismiss', key: 'site:instagram.com' }, { tab, frameId: 3 })).toEqual({ ok: false });
      f.changeSettings({ mode: 'aggressive' });
      await guard.settled();
      expect(await f.send({ type: 'guard:dismiss', key: 'site:instagram.com' }, { tab })).toEqual({ ok: false });
      expect(f.saved().blocked).toHaveLength(1);
    });

    it('closes the tab on Exit, keeping the window open when it is the last tab', async () => {
      expect(await f.send({ type: 'guard:exit' }, { tab: { id: 1, windowId: 9 } })).toEqual({ ok: true });
      expect(f.world.tabs.map((t) => t.id)).toEqual([2]);
      expect(f.api.tabs.create).not.toHaveBeenCalled();

      await f.send({ type: 'guard:exit' }, { tab: { id: 2, windowId: 9 } });
      expect(f.api.tabs.create).toHaveBeenCalledWith({ windowId: 9, active: true });
      expect(f.world.tabs).toHaveLength(1);
      expect(f.world.tabs[0]?.id).not.toBe(2);
    });

    it('sends the overlay fonts and ignores unknown messages', async () => {
      expect(await f.send({ type: 'guard:fonts' }, {})).toEqual({ fonts: [{ weight: '800', data: 'AAAA' }] });
      expect(await f.send({ type: 'other' }, {})).toBeUndefined();
      expect(await f.send('hello', {})).toBeUndefined();
    });
  });
});
