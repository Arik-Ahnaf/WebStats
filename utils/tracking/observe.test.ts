import { describe, expect, it, vi } from 'vitest';
import { observeActiveDomain, type BrowserStateApi } from './observe';
import { DEFAULT_TRACKING_SETTINGS, type TrackingSettings } from './settings';

interface World {
  window: { id?: number; focused: boolean; incognito: boolean };
  tab: { url?: string; audible?: boolean; incognito: boolean } | null;
  idle: 'active' | 'idle' | 'locked';
}

function fakeApi(overrides: Partial<World> = {}) {
  const world: World = {
    window: { id: 7, focused: true, incognito: false },
    tab: { url: 'https://www.youtube.com/watch?v=1', audible: false, incognito: false },
    idle: 'active',
    ...overrides,
  };
  const api: BrowserStateApi = {
    windows: { getLastFocused: vi.fn(async () => world.window) },
    tabs: { query: vi.fn(async () => (world.tab ? [world.tab] : [])) },
    idle: { queryState: vi.fn(async () => world.idle) },
  };
  return { api, world };
}

const settings = (patch: Partial<TrackingSettings> = {}): TrackingSettings => ({
  ...DEFAULT_TRACKING_SETTINGS,
  ...patch,
});

describe('observeActiveDomain', () => {
  it('returns the domain of the focused window’s active tab', async () => {
    const { api } = fakeApi();
    await expect(observeActiveDomain(api, settings())).resolves.toEqual({ domain: 'youtube.com', idle: false });
    expect(api.tabs.query).toHaveBeenCalledWith({ active: true, windowId: 7 });
    expect(api.idle.queryState).toHaveBeenCalledWith(60);
  });

  it('counts nothing when no browser window has focus', async () => {
    const { api } = fakeApi({ window: { id: 7, focused: false, incognito: false } });
    await expect(observeActiveDomain(api, settings())).resolves.toBeNull();
    expect(api.tabs.query).not.toHaveBeenCalled();
  });

  it('counts nothing when no window is open', async () => {
    const { api } = fakeApi();
    api.windows.getLastFocused = () => Promise.reject(new Error('No last-focused window'));
    await expect(observeActiveDomain(api, settings())).resolves.toBeNull();
  });

  it('counts nothing in private windows or tabs', async () => {
    const privateWindow = fakeApi({ window: { id: 7, focused: true, incognito: true } });
    await expect(observeActiveDomain(privateWindow.api, settings())).resolves.toBeNull();
    const privateTab = fakeApi({ tab: { url: 'https://example.com', incognito: true } });
    await expect(observeActiveDomain(privateTab.api, settings())).resolves.toBeNull();
  });

  it('counts nothing for untracked pages, missing tabs or excluded sites', async () => {
    const newTab = fakeApi({ tab: { url: 'chrome://newtab/', incognito: false } });
    await expect(observeActiveDomain(newTab.api, settings())).resolves.toBeNull();
    const noTab = fakeApi({ tab: null });
    await expect(observeActiveDomain(noTab.api, settings())).resolves.toBeNull();
    const noUrl = fakeApi({ tab: { incognito: false } });
    await expect(observeActiveDomain(noUrl.api, settings())).resolves.toBeNull();
    const excluded = fakeApi({ tab: { url: 'https://mail.google.com/', incognito: false } });
    await expect(observeActiveDomain(excluded.api, settings({ excludedSites: ['google.com'] }))).resolves.toBeNull();
  });

  it('counts nothing while tracking is turned off', async () => {
    const { api } = fakeApi();
    await expect(observeActiveDomain(api, settings({ enabled: false }))).resolves.toBeNull();
    expect(api.windows.getLastFocused).not.toHaveBeenCalled();
  });

  it('counts idle time when idle, unless the tab is playing audio', async () => {
    const idle = fakeApi({ idle: 'idle' });
    await expect(observeActiveDomain(idle.api, settings({ idleThresholdSeconds: 120 }))).resolves.toEqual({
      domain: 'youtube.com',
      idle: true,
    });
    expect(idle.api.idle.queryState).toHaveBeenCalledWith(120);
    const watching = fakeApi({ idle: 'idle', tab: { url: 'https://youtube.com/', audible: true, incognito: false } });
    await expect(observeActiveDomain(watching.api, settings())).resolves.toEqual({ domain: 'youtube.com', idle: false });
  });

  it('ignores idle when idle detection is off, but always pauses on a locked screen', async () => {
    const idle = fakeApi({ idle: 'idle' });
    await expect(observeActiveDomain(idle.api, settings({ idleDetection: false }))).resolves.toEqual({
      domain: 'youtube.com',
      idle: false,
    });
    const locked = fakeApi({ idle: 'locked', tab: { url: 'https://youtube.com/', audible: true, incognito: false } });
    await expect(observeActiveDomain(locked.api, settings({ idleDetection: false }))).resolves.toBeNull();
  });
});
