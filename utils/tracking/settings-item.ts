/**
 * The stored tracking settings. Kept apart from `settings.ts` because WXT
 * storage items read `browser.storage` as soon as they are defined, which only
 * works inside the extension.
 */
import { storage } from 'wxt/utils/storage';
import { DEFAULT_TRACKING_SETTINGS, type TrackingSettings } from './settings';

/** Read values through `normalizeTrackingSettings`; stored data may be partial or from an older version. */
export const trackingSettingsItem = storage.defineItem<TrackingSettings>('local:settings.tracking', {
  fallback: DEFAULT_TRACKING_SETTINGS,
});
