import { describe, expect, it } from 'vitest';
import { placeTooltip } from './chart-tooltip';

// Popup-sized window; the chart box sits near its left edge like in the Analytics card.
const viewport = { width: 384, height: 634 };
const chart = { left: 30, top: 180 };

describe('placeTooltip', () => {
  it('puts the tooltip to the right of the pointer when it fits', () => {
    const [x, y] = placeTooltip([20, 50], [120, 24], chart, viewport);
    expect(chart.left + x).toBe(30 + 20 + 10);
    expect(chart.top + y).toBe(180 + 50 + 10);
  });

  it('flips to the left when the right side would overflow', () => {
    const [x] = placeTooltip([300, 50], [120, 24], { left: 0, top: 0 }, viewport);
    expect(x).toBe(300 - 10 - 120);
  });

  it('never leaves the window on the left', () => {
    // Too wide for either side of the pointer: clamp to the window instead.
    const [x] = placeTooltip([40, 50], [360, 24], chart, viewport);
    expect(chart.left + x).toBeGreaterThanOrEqual(4);
    expect(chart.left + x + 360).toBeLessThanOrEqual(viewport.width - 4);
  });

  it('flips above the pointer near the bottom edge', () => {
    const [, y] = placeTooltip([50, 620], [120, 24], { left: 0, top: 0 }, viewport);
    expect(y).toBe(620 - 10 - 24);
  });
});
