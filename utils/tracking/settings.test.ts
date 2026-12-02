import { describe, expect, it } from 'vitest';
import { DEFAULT_TRACKING_SETTINGS, MIN_IDLE_THRESHOLD_SECONDS, normalizeTrackingSettings } from './settings';

describe('normalizeTrackingSettings', () => {
  it('uses the defaults for missing or malformed settings', () => {
    expect(normalizeTrackingSettings(undefined)).toEqual(DEFAULT_TRACKING_SETTINGS);
    expect(normalizeTrackingSettings('x')).toEqual(DEFAULT_TRACKING_SETTINGS);
    expect(normalizeTrackingSettings({ enabled: 'yes', excludedSites: 'a.com', idleThresholdSeconds: NaN })).toEqual(
      DEFAULT_TRACKING_SETTINGS,
    );
  });

  it('keeps valid values, drops non-string sites and clamps the idle threshold', () => {
    expect(
      normalizeTrackingSettings({
        enabled: false,
        excludedSites: ['a.com', 3, 'b.com'],
        idleDetection: false,
        idleThresholdSeconds: 5,
      }),
    ).toEqual({
      enabled: false,
      excludedSites: ['a.com', 'b.com'],
      idleDetection: false,
      idleThresholdSeconds: MIN_IDLE_THRESHOLD_SECONDS,
    });
    expect(normalizeTrackingSettings({ idleThresholdSeconds: 90.4 }).idleThresholdSeconds).toBe(90);
  });
});
