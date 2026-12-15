/** Formats a duration in minutes as "1h 20m", "58m" or "2h". */
export function formatDuration(totalMinutes: number): string {
  const minutes = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Formats a duration in minutes as whole hours, for example "40h". */
export function formatHours(totalMinutes: number): string {
  return `${Math.round(totalMinutes / 60)}h`;
}

/** Formats a percent change with a true minus sign (U+2212), for example "−12%". */
export function formatPercentChange(change: number): string {
  const rounded = Math.round(change);
  if (rounded < 0) return `−${Math.abs(rounded)}%`;
  if (rounded > 0) return `+${rounded}%`;
  return '0%';
}

/**
 * Picks a y-axis range with five evenly spaced gridlines (four steps) that
 * contains every value, with one step of headroom below the lowest value.
 * The design's 80h–127h data gives 60h–140h in steps of 20h.
 */
export function niceAxisRange(values: number[]): { min: number; max: number; step: number } {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000];
  for (const step of steps) {
    const min = Math.max(0, Math.floor(lo / step) * step - step);
    if (min + step * 4 >= hi) return { min, max: min + step * 4, step };
  }
  const step = Math.ceil(hi / 4);
  return { min: 0, max: step * 4, step };
}

/** Whole hours from 10h up ("40h"), otherwise hours and minutes ("3h 14m"). */
export function formatCompactDuration(totalMinutes: number): string {
  return totalMinutes >= 600 ? formatHours(totalMinutes) : formatDuration(totalMinutes);
}

/**
 * Picks a y-axis for durations that starts at zero and has four equal steps
 * covering `maxMinutes`. Steps are round durations (15m, 1h, 2h, 10h, ...),
 * so the design's 5h 26m peak gives 0h–8h in steps of 2h.
 */
export function durationAxisRange(maxMinutes: number): { max: number; step: number } {
  const steps = [5, 10, 15, 30, 60, 120, 180, 300, 600, 1200, 1800, 3000, 6000, 12000, 30000, 60000];
  for (const step of steps) {
    if (step * 4 >= maxMinutes) return { max: step * 4, step };
  }
  const step = Math.ceil(maxMinutes / 4 / 60) * 60;
  return { max: step * 4, step };
}

/** Formats a percent change with an arrow and one decimal, for example "↓ 13.4%". */
export function formatPercentDelta(change: number): string {
  const rounded = Math.round(Math.abs(change) * 10) / 10;
  if (rounded === 0) return '0%';
  return `${change < 0 ? '↓' : '↑'} ${rounded}%`;
}

/** Escapes text for HTML strings, such as ECharts tooltips, which ECharts sets as innerHTML. */
export function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
