import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64 } from './base64';
import { findBlock, hostMatches, resetText, restoreGuardState, type GuardState } from './state';

const state: GuardState = {
  version: 1,
  day: '2026-12-02',
  resetHour: 0,
  resetsAt: 2_000,
  limits: { sharedLimitsEnabled: true, groups: [], sites: [{ domain: 'youtube.com', minutes: 30, groupId: null }] },
  exhausted: ['site:youtube.com'],
  dismissed: [],
  enabled: true,
  mode: 'aggressive',
  blocked: [{ domain: 'youtube.com', key: 'site:youtube.com' }],
};

describe('restoreGuardState', () => {
  it('keeps a valid state', () => {
    expect(restoreGuardState(JSON.parse(JSON.stringify(state)))).toEqual(state);
  });

  it('rejects missing or malformed state', () => {
    expect(restoreGuardState(undefined)).toBeNull();
    expect(restoreGuardState({ ...state, version: 2 })).toBeNull();
    expect(restoreGuardState({ ...state, day: 'yesterday' })).toBeNull();
    expect(restoreGuardState({ ...state, resetHour: 24 })).toBeNull();
    expect(restoreGuardState({ ...state, resetsAt: 'soon' })).toBeNull();
  });

  it('drops malformed entries and defaults the mode to Light', () => {
    const restored = restoreGuardState({
      ...state,
      mode: 'nuclear',
      blocked: [{ domain: 'a.com', key: 'site:a.com' }, { domain: '' }, 'x', null],
      exhausted: ['site:a.com', 3],
    });
    expect(restored?.mode).toBe('light');
    expect(restored?.blocked).toEqual([{ domain: 'a.com', key: 'site:a.com' }]);
    expect(restored?.exhausted).toEqual(['site:a.com']);
  });
});

describe('findBlock', () => {
  it('matches the domain and its subdomains only', () => {
    expect(findBlock(state, 'youtube.com', 1_000)?.key).toBe('site:youtube.com');
    expect(findBlock(state, 'WWW.YouTube.com.', 1_000)?.key).toBe('site:youtube.com');
    expect(findBlock(state, 'music.youtube.com', 1_000)).not.toBeNull();
    expect(findBlock(state, 'notyoutube.com', 1_000)).toBeNull();
    expect(findBlock(state, 'youtube.com.evil.org', 1_000)).toBeNull();
  });

  it('lets everything through once the day is over or the guard is off', () => {
    expect(findBlock(state, 'youtube.com', 2_000)).toBeNull();
    expect(findBlock({ ...state, enabled: false }, 'youtube.com', 1_000)).toBeNull();
    expect(findBlock(null, 'youtube.com', 1_000)).toBeNull();
  });

  it('handles IP hosts', () => {
    const ip = { ...state, blocked: [{ domain: '::1', key: 'site:::1' }] };
    expect(findBlock(ip, '[::1]', 1_000)).not.toBeNull();
    expect(hostMatches('192.168.1.10', '192.168.1.1')).toBe(false);
  });
});

describe('resetText', () => {
  it('names the reset time the way the design does', () => {
    expect(resetText(0)).toBe('The usage limit will reset after midnight');
    expect(resetText(4)).toBe('The usage limit will reset at 4 AM');
    expect(resetText(12)).toBe('The usage limit will reset at noon');
    expect(resetText(18)).toBe('The usage limit will reset at 6 PM');
  });
});

describe('base64', () => {
  it('round-trips bytes, including large files', () => {
    const bytes = new Uint8Array(100_000).map((_, i) => (i * 7) % 256);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});
