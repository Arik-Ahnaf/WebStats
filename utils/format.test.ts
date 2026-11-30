import { describe, expect, it } from 'vitest';
import {
  formatCompactDuration,
  formatDuration,
  formatHours,
  formatPercentChange,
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
