import { describe, expect, it } from 'vitest';
import { carryUsage, restoreCarriedUsage, withCarriedUsage } from './carried-usage';

const map = (o: Record<string, number>) => new Map(Object.entries(o));

describe('carried usage after Clear data', () => {
  it('keeps cleared time counting toward the same day only', () => {
    const carried = carryUsage(null, '2026-12-10', 0, map({ 'a.com': 30_000, 'b.com': 0 }));
    expect(carried.ms).toEqual({ 'a.com': 30_000 });
    expect(withCarriedUsage(map({ 'a.com': 5_000, 'c.com': 1 }), carried, '2026-12-10', 0)).toEqual(
      map({ 'a.com': 35_000, 'c.com': 1 }),
    );
    // The next day, or a different reset hour, starts fresh.
    expect(withCarriedUsage(map({ 'a.com': 5_000 }), carried, '2026-12-11', 0)).toEqual(map({ 'a.com': 5_000 }));
    expect(withCarriedUsage(map({}), carried, '2026-12-10', 4)).toEqual(map({}));
  });

  it('adds a second clear on the same day and drops an older day', () => {
    const first = carryUsage(null, '2026-12-10', 0, map({ 'a.com': 10 }));
    expect(carryUsage(first, '2026-12-10', 0, map({ 'a.com': 5, 'b.com': 2 })).ms).toEqual({ 'a.com': 15, 'b.com': 2 });
    expect(carryUsage(first, '2026-12-11', 0, map({ 'b.com': 2 })).ms).toEqual({
      'b.com': 2,
    });
  });

  it('restores only valid saved values', () => {
    const saved = carryUsage(null, '2026-12-10', 0, map({ 'a.com': 10 }));
    expect(restoreCarriedUsage(structuredClone(saved))).toEqual(saved);
    expect(
      restoreCarriedUsage({
        ...saved,
        ms: { 'a.com': 'x', 'b.com': -1, 'c.com': 3 },
      })?.ms,
    ).toEqual({ 'c.com': 3 });
    expect(restoreCarriedUsage({ ...saved, day: 'today' })).toBeNull();
    expect(restoreCarriedUsage({ ...saved, version: 2 })).toBeNull();
    expect(restoreCarriedUsage(undefined)).toBeNull();
  });
});
