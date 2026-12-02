import { domainForUrl } from './tracking/domain';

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

/**
 * Smallest time left today across every limit that applies, in minutes
 * (never below zero), or null when no limit applies. Individual limits count
 * one site's time; a group's shared limit counts the combined time of its
 * sites that fall back to it. Guard sites are matched to usage by the domain
 * their time is grouped under.
 */
export function minutesRemainingToday(
  settings: {
    sharedLimitsEnabled: boolean;
    groups: { id: string; minutes: number; enabled: boolean }[];
    sites: { domain: string; minutes: number | null; groupId: string | null }[];
  },
  minutesByDomain: ReadonlyMap<string, number>,
): number | null {
  const used = (domain: string) => minutesByDomain.get(domainForUrl(`https://${domain}/`) ?? domain) ?? 0;
  const groups = new Map(settings.groups.map((g) => [g.id, g]));
  const groupUse = new Map<string, number>();
  const left: number[] = [];

  for (const site of settings.sites) {
    const group = site.groupId ? groups.get(site.groupId) : undefined;
    const limit = effectiveLimit(site.minutes, group, settings.sharedLimitsEnabled);
    if (limit.minutes === null) continue;
    if (limit.source === 'individual') left.push(limit.minutes - used(site.domain));
    else if (site.groupId) groupUse.set(site.groupId, (groupUse.get(site.groupId) ?? 0) + used(site.domain));
  }
  for (const [id, minutes] of groupUse) left.push((groups.get(id)?.minutes ?? 0) - minutes);
  return left.length > 0 ? Math.max(0, Math.min(...left)) : null;
}
