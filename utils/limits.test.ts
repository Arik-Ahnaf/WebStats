import { describe, expect, it } from 'vitest';
import {
  effectiveLimit,
  formatLimit,
  limitRules,
  minuteOptions,
  minutesLeft,
  minutesRemainingToday,
  normalizeDomain,
  stricterRules,
} from './limits';

describe('normalizeDomain', () => {
  it('strips scheme, www, path, port and case', () => {
    expect(normalizeDomain('https://www.YouTube.com/watch?v=1')).toBe('youtube.com');
    expect(normalizeDomain('  reddit.com/r/all ')).toBe('reddit.com');
    expect(normalizeDomain('localhost.dev:8080')).toBe('localhost.dev');
    expect(normalizeDomain('news.ycombinator.com.')).toBe('news.ycombinator.com');
  });

  it('rejects things that are not domains', () => {
    expect(normalizeDomain('')).toBeNull();
    expect(normalizeDomain('example')).toBeNull();
    expect(normalizeDomain('exa mple.com')).toBeNull();
    expect(normalizeDomain('-bad.com')).toBeNull();
  });
});

describe('minuteOptions', () => {
  it('includes a non-preset current value in order', () => {
    const values = minuteOptions(25).map((o) => o.value);
    expect(values).toContain('25');
    expect(values.indexOf('25')).toBe(values.indexOf('20') + 1);
  });
});

describe('formatLimit', () => {
  it('always uses minutes', () => {
    expect(formatLimit(60)).toBe('60m');
    expect(formatLimit(30)).toBe('30m');
    expect(formatLimit(120)).toBe('120m');
  });
});

describe('effectiveLimit', () => {
  const socials = { minutes: 60, enabled: true };

  it('lets an individual limit override the group limit', () => {
    expect(effectiveLimit(30, socials, true)).toEqual({ minutes: 30, source: 'individual' });
    expect(effectiveLimit(90, socials, true)).toEqual({ minutes: 90, source: 'individual' });
  });

  it('falls back to the group limit when there is no individual limit', () => {
    expect(effectiveLimit(null, socials, true)).toEqual({ minutes: 60, source: 'group' });
  });

  it('ignores a group limit that is turned off', () => {
    expect(effectiveLimit(null, { minutes: 60, enabled: false }, true)).toEqual({ minutes: null, source: null });
    expect(effectiveLimit(null, socials, false)).toEqual({ minutes: null, source: null });
    expect(effectiveLimit(null, undefined, true)).toEqual({ minutes: null, source: null });
  });
});

describe('minutesRemainingToday', () => {
  const settings = {
    sharedLimitsEnabled: true,
    groups: [{ id: 'socials', minutes: 60, enabled: true }],
    sites: [
      { domain: 'instagram.com', minutes: 30, groupId: null },
      { domain: 'facebook.com', minutes: null, groupId: 'socials' },
      { domain: 'm.reddit.com', minutes: null, groupId: 'socials' },
      { domain: 'x.com', minutes: 20, groupId: 'socials' },
    ],
  };

  it('returns the smallest time left across individual and shared limits', () => {
    const usage = new Map([
      ['instagram.com', 12],
      ['facebook.com', 25],
      ['reddit.com', 20],
      ['x.com', 5],
    ]);
    // instagram 18 left, x 15 left, socials group (facebook + reddit) 15 left.
    expect(minutesRemainingToday(settings, usage)).toBe(15);
    usage.set('facebook.com', 39);
    expect(minutesRemainingToday(settings, usage)).toBe(1);
  });

  it('never goes below zero, and ignores group limits that are off', () => {
    expect(minutesRemainingToday(settings, new Map([['instagram.com', 45]]))).toBe(0);
    const off = { ...settings, sharedLimitsEnabled: false, sites: settings.sites.filter((s) => s.minutes === null) };
    expect(minutesRemainingToday(off, new Map())).toBeNull();
    expect(minutesRemainingToday({ ...settings, sites: [] }, new Map())).toBeNull();
  });
});

describe('limitRules', () => {
  it('makes one rule per individual limit and per group in use, by registrable domain', () => {
    expect(
      limitRules({
        sharedLimitsEnabled: true,
        groups: [
          { id: 'socials', minutes: 60, enabled: true },
          { id: 'off', minutes: 5, enabled: false },
        ],
        sites: [
          { domain: 'm.youtube.com', minutes: 30, groupId: null },
          { domain: 'facebook.com', minutes: null, groupId: 'socials' },
          { domain: 'www.facebook.com', minutes: null, groupId: 'socials' },
          { domain: 'old.reddit.com', minutes: null, groupId: 'socials' },
          { domain: 'x.com', minutes: 20, groupId: 'socials' },
          { domain: 'tiktok.com', minutes: null, groupId: 'off' },
        ],
      }),
    ).toEqual([
      { key: 'site:m.youtube.com', minutes: 30, domains: ['youtube.com'] },
      { key: 'site:x.com', minutes: 20, domains: ['x.com'] },
      { key: 'group:socials', minutes: 60, domains: ['facebook.com', 'reddit.com'] },
    ]);
  });
});

describe('stricterRules', () => {
  it('keeps every rule of both, with the lower minutes where both have one', () => {
    const a = [
      { key: 'site:a.com', minutes: 30, domains: ['a.com'] },
      { key: 'group:g', minutes: 60, domains: ['b.com'] },
    ];
    const b = [
      { key: 'site:a.com', minutes: 90, domains: ['a.com'] },
      { key: 'group:g', minutes: 45, domains: ['c.com'] },
      { key: 'site:d.com', minutes: 5, domains: ['d.com'] },
    ];
    expect(stricterRules(a, b)).toEqual([
      { key: 'site:a.com', minutes: 30, domains: ['a.com'] },
      { key: 'group:g', minutes: 45, domains: ['b.com', 'c.com'] },
      { key: 'site:d.com', minutes: 5, domains: ['d.com'] },
    ]);
  });

  it('counts used-up limits as having no time left', () => {
    const rules = [{ key: 'site:a.com', minutes: 30, domains: ['a.com'] }];
    expect(minutesLeft(rules, new Map([['a.com', 10]]))).toBe(20);
    expect(minutesLeft(rules, new Map([['a.com', 10]]), ['site:a.com'])).toBe(0);
    expect(minutesLeft([], new Map())).toBeNull();
  });
});
