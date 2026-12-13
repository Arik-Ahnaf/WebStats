/**
 * Reads the browser's current state and decides which domain, if any, the
 * user is spending time on right now.
 *
 * Time counts only for the active tab of the focused browser window, and only
 * while the user is present:
 * - Nothing counts when no browser window has focus (another app is in front,
 *   the browser is minimized), the tab is private (incognito), the page is not
 *   a tracked URL, or its site is excluded.
 * - A locked screen always pauses tracking.
 * - With idle detection on, no input for the threshold pauses active time,
 *   unless the active tab is playing audio (watching a video counts). The
 *   time still counts, as idle time on that domain, until the user is back or
 *   the screen locks.
 */
import { isExcludedHost, parseTrackedUrl } from './domain';
import type { TrackingSettings } from './settings';

/** The parts of the `browser` API the observer reads, injectable for tests. */
export interface BrowserStateApi {
  windows: {
    getLastFocused(): Promise<{ id?: number; focused: boolean; incognito: boolean }>;
  };
  tabs: {
    query(query: { active: true; windowId: number }): Promise<
      { url?: string; audible?: boolean; incognito: boolean }[]
    >;
  };
  idle: {
    queryState(detectionIntervalInSeconds: number): Promise<string>;
  };
}

/** What to count right now: time on `domain`, as idle time when `idle` is true. */
export interface Observation {
  domain: string;
  idle: boolean;
}

/** What to count time for right now, or null when nothing should be counted. */
export async function observeActiveDomain(
  api: BrowserStateApi,
  settings: TrackingSettings,
): Promise<Observation | null> {
  if (!settings.enabled) return null;

  // Rejects when no window is open, such as while the browser is closing.
  const win = await api.windows.getLastFocused().catch(() => null);
  if (!win?.focused || win.incognito || win.id === undefined) return null;

  const [tab] = await api.tabs.query({ active: true, windowId: win.id });
  if (!tab?.url || tab.incognito) return null;

  const target = parseTrackedUrl(tab.url);
  if (!target || isExcludedHost(target.hostname, settings.excludedSites)) return null;

  const idle = await api.idle.queryState(settings.idleThresholdSeconds);
  if (idle === 'locked') return null;
  return { domain: target.domain, idle: idle === 'idle' && settings.idleDetection && !tab.audible };
}
