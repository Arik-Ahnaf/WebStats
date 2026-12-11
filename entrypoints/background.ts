import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import dmSans700 from '@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2';
import dmSans800 from '@fontsource/dm-sans/files/dm-sans-latin-800-normal.woff2';
import { bytesToBase64 } from '@/utils/guard/base64';
import { carryUsage, CARRIED_USAGE_KEY, restoreCarriedUsage, withCarriedUsage } from '@/utils/guard/carried-usage';
import { GuardService } from '@/utils/guard/service';
import { GUARD_STATE_KEY, type GuardFont } from '@/utils/guard/state';
import { guardSettingsItem } from '@/utils/settings/items';
import { DEFAULT_RESET_HOUR } from '@/utils/stats/periods';
import { TrackingService } from '@/utils/tracking/service';
import { currentStatsDate } from '@/utils/tracking/local-time';
import { trackingSettingsItem } from '@/utils/tracking/settings-item';
import { isClearUsageMessage, usageClearedAtItem, type ClearUsageReply } from '@/utils/tracking/messages';
import {
  clearUsage,
  commitTracker,
  loadTrackerState,
  openUsageDb,
  readUsageForDays,
  type UsageDb,
} from '@/utils/tracking/usage-db';

/** The overlay's DM Sans weights, read from the extension package and sent to content scripts as base64. */
let fonts: Promise<GuardFont[]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all(
    [
      { weight: '700', url: dmSans700 },
      { weight: '800', url: dmSans800 },
    ].map(async ({ weight, url }) => {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`Could not load ${url}: ${response.status}`);
      return { weight, data: bytesToBase64(new Uint8Array(await response.arrayBuffer())) };
    }),
  ).catch((error: unknown) => {
    fonts = null;
    throw error;
  }));

export default defineBackground(() => {
  let db: Promise<UsageDb> | null = null;
  // Reopen on the next use if opening failed, instead of caching the rejection.
  const getDb = () =>
    (db ??= openUsageDb().catch((error: unknown) => {
      db = null;
      throw error;
    }));

  /** Time on stats day `day` per registrable domain, in ms, including the open session. */
  const readDayTotals = async (day: string, resetHour: number) => {
    const totals = new Map<string, number>();
    for (const r of await readUsageForDays(await getDb(), day, day, resetHour)) {
      totals.set(r.domain, (totals.get(r.domain) ?? 0) + r.ms);
    }
    return totals;
  };
  const loadCarriedUsage = async () =>
    restoreCarriedUsage((await browser.storage.local.get(CARRIED_USAGE_KEY))[CARRIED_USAGE_KEY]);

  /**
   * Before "Clear data" deletes the history, saves today's time per site so
   * Attention Guard keeps counting it until the next reset. Rolled back if the
   * delete fails, so the time is never counted twice.
   */
  const clearUsageKeepingGuardTime = async () => {
    const resetHour = DEFAULT_RESET_HOUR;
    const day = currentStatsDate(Date.now(), resetHour);
    let previous: Awaited<ReturnType<typeof loadCarriedUsage>> = null;
    await tracking
      .clearData(async () => {
        previous = await loadCarriedUsage();
        const carried = carryUsage(previous, day, resetHour, await readDayTotals(day, resetHour));
        await browser.storage.local.set({ [CARRIED_USAGE_KEY]: carried });
      })
      .catch(async (error: unknown) => {
        await browser.storage.local.set({ [CARRIED_USAGE_KEY]: previous }).catch(() => undefined);
        throw error;
      });
    await usageClearedAtItem.setValue(Date.now());
  };

  const guard = new GuardService({
    api: browser,
    store: {
      load: async () => (await browser.storage.local.get(GUARD_STATE_KEY))[GUARD_STATE_KEY],
      save: (state) => browser.storage.local.set({ [GUARD_STATE_KEY]: state }),
    },
    getSettings: () => guardSettingsItem.getValue(),
    watchSettings: (callback) => void guardSettingsItem.watch(callback),
    // Time removed by "Clear data" today still counts toward today's limits.
    readUsage: async (day, resetHour) => {
      const [totals, carried] = await Promise.all([readDayTotals(day, resetHour), loadCarriedUsage()]);
      return withCarriedUsage(totals, carried, day, resetHour);
    },
    loadFonts,
    resetHour: DEFAULT_RESET_HOUR,
    onError: (error) => console.error('[WebStats] guard:', error),
  });

  const tracking = new TrackingService({
    api: browser,
    store: {
      load: async () => loadTrackerState(await getDb()),
      commit: async (state, deltas) => commitTracker(await getDb(), state, deltas),
      clear: async (state) => clearUsage(await getDb(), state),
    },
    getSettings: () => trackingSettingsItem.getValue(),
    watchSettings: (callback) => void trackingSettingsItem.watch(callback),
    // Time on a blocked site is time spent looking at the overlay, not the site.
    isPaused: (domain) => guard.isBlocked(domain),
    onTracked: (domains) => guard.noteTracked(domains),
    onError: (error) => console.error('[WebStats] tracking:', error),
  });
  // "Clear data" from the popup. Only the extension's own pages (sender URL in the
  // extension origin) may wipe usage, never a content script running in a website.
  const extensionOrigin = browser.runtime.getURL('/');
  browser.runtime.onMessage.addListener((message: unknown, sender, sendResponse) => {
    if (!isClearUsageMessage(message) || !sender.url?.startsWith(extensionOrigin)) return false;
    const reply = (response: ClearUsageReply) => sendResponse(response);
    clearUsageKeepingGuardTime().then(
      () => reply({ ok: true }),
      (error: unknown) => {
        console.error('[WebStats] could not clear usage:', error);
        reply({ ok: false });
      },
    );
    // Keeps the channel open for the async reply.
    return true;
  });

  // Listeners must be registered synchronously, before the first await, so the
  // event that woke the service worker reaches them.
  guard.start();
  tracking.start();
});
