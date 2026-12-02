import { browser } from 'wxt/browser';
import { defineBackground } from 'wxt/utils/define-background';
import { TrackingService } from '@/utils/tracking/service';
import { trackingSettingsItem } from '@/utils/tracking/settings-item';
import { commitTracker, loadTrackerState, openUsageDb, type UsageDb } from '@/utils/tracking/usage-db';

export default defineBackground(() => {
  let db: Promise<UsageDb> | null = null;
  // Reopen on the next use if opening failed, instead of caching the rejection.
  const getDb = () =>
    (db ??= openUsageDb().catch((error: unknown) => {
      db = null;
      throw error;
    }));

  const tracking = new TrackingService({
    api: browser,
    store: {
      load: async () => loadTrackerState(await getDb()),
      commit: async (state, deltas) => commitTracker(await getDb(), state, deltas),
    },
    getSettings: () => trackingSettingsItem.getValue(),
    watchSettings: (callback) => void trackingSettingsItem.watch(callback),
    onError: (error) => console.error('[WebStats] tracking:', error),
  });
  // Listeners must be registered synchronously, before the first await, so the
  // event that woke the service worker reaches them.
  tracking.start();
});
