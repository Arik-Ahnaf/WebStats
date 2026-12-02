/**
 * Settings that control what the tracker counts. Stored in
 * `browser.storage.local` under `settings.tracking` (see `settings-item.ts`);
 * the background re-reads them whenever they change, so the Settings page
 * only has to write them.
 */

export interface TrackingSettings {
  /** Master switch ("Enable tracking" on the Settings page). */
  enabled: boolean;
  /** Domains never tracked, including their subdomains. */
  excludedSites: string[];
  /** Pause tracking after `idleThresholdSeconds` without keyboard or mouse input. */
  idleDetection: boolean;
  /** Seconds without input before the user counts as idle. */
  idleThresholdSeconds: number;
}

/** Browsers reject idle detection intervals under 15 seconds. */
export const MIN_IDLE_THRESHOLD_SECONDS = 15;

export const DEFAULT_TRACKING_SETTINGS: TrackingSettings = {
  enabled: true,
  excludedSites: [],
  idleDetection: true,
  idleThresholdSeconds: 60,
};

/** Fills in defaults and clamps values, so partial or old stored settings still work. */
export function normalizeTrackingSettings(value: unknown): TrackingSettings {
  const v = (value && typeof value === 'object' ? value : {}) as Partial<Record<keyof TrackingSettings, unknown>>;
  const d = DEFAULT_TRACKING_SETTINGS;
  const threshold = typeof v.idleThresholdSeconds === 'number' && Number.isFinite(v.idleThresholdSeconds)
    ? Math.max(MIN_IDLE_THRESHOLD_SECONDS, Math.round(v.idleThresholdSeconds))
    : d.idleThresholdSeconds;
  return {
    enabled: typeof v.enabled === 'boolean' ? v.enabled : d.enabled,
    excludedSites: Array.isArray(v.excludedSites)
      ? v.excludedSites.filter((s): s is string => typeof s === 'string')
      : [...d.excludedSites],
    idleDetection: typeof v.idleDetection === 'boolean' ? v.idleDetection : d.idleDetection,
    idleThresholdSeconds: threshold,
  };
}
