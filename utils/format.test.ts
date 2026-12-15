import { describe, expect, it } from 'vitest';
import {
  escapeHtml,
  durationAxisRange,
  formatCompactDuration,
  formatDuration,
  formatHours,
  formatPercentChange,
  formatPercentDelta,
  niceAxisRange,
} from './format';

describe('formatDuration', () => {
  it('formats minutes, hours and both', () => {
    expect(formatDuration(58)).toBe('58m');
    expect(formatDuration(80)).toBe('1h 20m');
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(204)).toBe('3h 24m');
    expect(formatDuration(0)).toBe('0m');
    expect(formatDuration(-5)).toBe('0m');
  });
});

describe('formatHours', () => {
  it('rounds to whole hours', () => {
    expect(formatHours(2400)).toBe('40h');
    expect(formatHours(89)).toBe('1h');
  });
});

describe('formatPercentChange', () => {
  it('uses a true minus sign for decreases', () => {
    expect(formatPercentChange(-12)).toBe('−12%');
    expect(formatPercentChange(7.6)).toBe('+8%');
    expect(formatPercentChange(0.2)).toBe('0%');
  });
});

describe('niceAxisRange', () => {
  it('matches the design scale for the monthly chart', () => {
    expect(niceAxisRange([80, 100, 127, 110])).toEqual({ min: 60, max: 140, step: 20 });
  });
  it('always contains every value', () => {
    for (const values of [[1, 2, 3], [0, 0], [5, 900], [33, 34, 35], [240, 310, 280, 355]]) {
      const { min, max } = niceAxisRange(values);
      expect(min).toBeLessThanOrEqual(Math.min(...values));
      expect(max).toBeGreaterThanOrEqual(Math.max(...values));
    }
  });
});

describe('formatCompactDuration', () => {
  it('switches to whole hours from 10h', () => {
    expect(formatCompactDuration(194)).toBe('3h 14m');
    expect(formatCompactDuration(6000)).toBe('100h');
  });
});

describe('durationAxisRange', () => {
  it('uses four round steps from zero', () => {
    expect(durationAxisRange(326)).toEqual({ max: 480, step: 120 });
    expect(durationAxisRange(25)).toEqual({ max: 40, step: 10 });
    expect(durationAxisRange(7620)).toEqual({ max: 12000, step: 3000 });
    expect(durationAxisRange(240)).toEqual({ max: 240, step: 60 });
  });
});

describe('formatPercentDelta', () => {
  it('shows direction and one decimal', () => {
    expect(formatPercentDelta(-13.386)).toBe('↓ 13.4%');
    expect(formatPercentDelta(5)).toBe('↑ 5%');
    expect(formatPercentDelta(0.01)).toBe('0%');
  });
});

describe('escapeHtml', () => {
  it('escapes markup characters and keeps plain text', () => {
    expect(escapeHtml('<img src=x onerror="a()">')).toBe('&#60;img src=x onerror=&#34;a()&#34;&#62;');
    expect(escapeHtml("a & 'b'")).toBe('a &#38; &#39;b&#39;');
    expect(escapeHtml('example.co.uk')).toBe('example.co.uk');
  });
});
