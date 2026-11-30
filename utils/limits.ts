/** Preset daily limits, in minutes, offered in the limit pickers. */
export const MINUTE_PRESETS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240];

/** Picker options for the presets, plus `current` if it is not a preset. */
export function minuteOptions(current?: number): { value: string; label: string }[] {
  const values = new Set(MINUTE_PRESETS);
  if (current !== undefined && current > 0) values.add(current);
  return [...values].sort((a, b) => a - b).map((m) => ({ value: String(m), label: String(m) }));
}

/** Formats a daily limit the way the design shows it: always minutes, "60m". */
export function formatLimit(minutes: number): string {
  return `${Math.round(minutes)}m`;
}

/**
 * Normalises what the user typed into a bare domain: drops the scheme, a
 * leading "www.", any path, query, port or trailing dot, and lowercases it.
 * Returns null if the result does not look like a domain.
 */
export function normalizeDomain(input: string): string | null {
  let s = input.trim().toLowerCase();
  s = s.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  s = s.split(/[/?#]/)[0] ?? '';
  s = s.replace(/:\d+$/, '').replace(/\.$/, '').replace(/^www\./, '');
  const label = '[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?';
  return new RegExp(`^(?:${label}\\.)+[a-z]{2,63}$`).test(s) ? s : null;
}

export interface EffectiveLimit {
  /** Daily limit in minutes, or null when no limit applies. */
  minutes: number | null;
  source: 'individual' | 'group' | null;
}

/**
 * The limit that applies to one site. An individual limit always wins; a
 * site with no individual limit falls back to its group's shared limit,
 * which applies only while shared limits and that group are both on.
 */
export function effectiveLimit(
  individualMinutes: number | null,
  group: { minutes: number; enabled: boolean } | undefined,
  sharedLimitsEnabled: boolean,
): EffectiveLimit {
  if (individualMinutes !== null) return { minutes: individualMinutes, source: 'individual' };
  if (group && group.enabled && sharedLimitsEnabled) return { minutes: group.minutes, source: 'group' };
  return { minutes: null, source: null };
}
