import { describe, expect, it } from 'vitest';
import { DEFAULT_APPEARANCE_SETTINGS, normalizeAppearanceSettings } from './appearance';
import { DEFAULT_GUARD_SETTINGS, normalizeGuardSettings } from './guard';

describe('normalizeGuardSettings', () => {
  it('uses the defaults for missing or malformed settings', () => {
    expect(normalizeGuardSettings(undefined)).toEqual(DEFAULT_GUARD_SETTINGS);
    expect(normalizeGuardSettings({ enabled: 'yes', mode: 'strict', groups: 'x', sites: null })).toEqual(
      DEFAULT_GUARD_SETTINGS,
    );
  });

  it('keeps valid groups and sites and drops broken ones', () => {
    const value = normalizeGuardSettings({
      enabled: false,
      mode: 'aggressive',
      sharedLimitsEnabled: false,
      groups: [{ id: 'g', name: 'Socials', minutes: 60 }, { id: 'bad', name: 'No minutes' }, 'nope'],
      sites: [
        { domain: 'a.com', minutes: 30, groupId: null },
        { domain: 'b.com', minutes: null, groupId: 'g' },
        { domain: 'c.com', minutes: null, groupId: 'missing' }, // no limit and no group: dropped
        { domain: 'd.com', minutes: 15, groupId: 'missing' }, // keeps its own limit
        { minutes: 10 },
      ],
    });
    expect(value).toEqual({
      enabled: false,
      mode: 'aggressive',
      sharedLimitsEnabled: false,
      groups: [{ id: 'g', name: 'Socials', minutes: 60, enabled: true }],
      sites: [
        { domain: 'a.com', minutes: 30, groupId: null },
        { domain: 'b.com', minutes: null, groupId: 'g' },
        { domain: 'd.com', minutes: 15, groupId: null },
      ],
    });
  });
});

describe('normalizeAppearanceSettings', () => {
  it('accepts known themes only', () => {
    expect(normalizeAppearanceSettings({ theme: 'system' })).toEqual({ theme: 'system' });
    expect(normalizeAppearanceSettings({ theme: 'neon' })).toEqual(DEFAULT_APPEARANCE_SETTINGS);
    expect(normalizeAppearanceSettings(null)).toEqual(DEFAULT_APPEARANCE_SETTINGS);
  });
});

import { resolveTheme } from '@/utils/theme/palette';

describe('resolveTheme', () => {
  it('keeps an explicit choice and follows the system for "system"', () => {
    expect(resolveTheme('dark', true)).toBe('dark');
    expect(resolveTheme('light', false)).toBe('light');
    expect(resolveTheme('system', true)).toBe('light');
    expect(resolveTheme('system', false)).toBe('dark');
  });
});
