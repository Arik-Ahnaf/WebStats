/**
 * Stored settings items for extension pages. Kept apart from the plain
 * settings modules because WXT storage items read `browser.storage` as soon
 * as they are defined, which only works inside the extension.
 */
import { storage } from 'wxt/utils/storage';
import { DEFAULT_APPEARANCE_SETTINGS, type AppearanceSettings } from './appearance';
import { GUARD_STATE_KEY, type GuardState } from '../guard/state';
import { DEFAULT_GUARD_SETTINGS, type GuardSettings } from './guard';

export { trackingSettingsItem } from '../tracking/settings-item';

/** Read values through `normalizeGuardSettings`. */
export const guardSettingsItem = storage.defineItem<GuardSettings>('local:settings.guard', {
  fallback: DEFAULT_GUARD_SETTINGS,
});

/** Attention Guard's state for today, written by the background. Read values through `restoreGuardState`. */
export const guardStateItem = storage.defineItem<GuardState | null>(`local:${GUARD_STATE_KEY}`, { fallback: null });

/** Read values through `normalizeAppearanceSettings`. */
export const appearanceSettingsItem = storage.defineItem<AppearanceSettings>('local:settings.appearance', {
  fallback: DEFAULT_APPEARANCE_SETTINGS,
});
