import { describe, expect, it } from 'vitest';
import { effectiveLimit, formatLimit, minuteOptions, normalizeDomain } from './limits';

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
