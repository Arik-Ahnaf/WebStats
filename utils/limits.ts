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

/** The limit settings the rules below read (the Guard settings, or a day's copy of them). */
export interface LimitSettings {
  sharedLimitsEnabled: boolean;
  groups: { id: string; minutes: number; enabled: boolean }[];
  sites: { domain: string; minutes: number | null; groupId: string | null }[];
}

/** One limit in force and the registrable domains whose time counts toward it. */
export interface LimitRule {
  /** `site:<domain>` for an individual limit, `group:<id>` for a group's shared limit. */
  key: string;
  minutes: number;
  domains: string[];
}

export const siteKey = (domain: string) => `site:${domain}`;
export const groupKey = (groupId: string) => `group:${groupId}`;

/** The domain a guard site's time is grouped under: `m.youtube.com` → `youtube.com`. */
export function registrableDomain(siteDomain: string): string {
  return domainForUrl(`https://${siteDomain}/`) ?? siteDomain;
}

/**
 * The limits that apply, one rule per individual limit and per group in use.
 * Individual limits count one site's time; a group's shared limit counts the
 * combined time of its sites that fall back to it. Guard sites are matched to
 * usage by the domain their time is grouped under.
 */
export function limitRules(settings: LimitSettings): LimitRule[] {
  const groups = new Map(settings.groups.map((g) => [g.id, g]));
  const rules: LimitRule[] = [];
  const groupDomains = new Map<string, Set<string>>();

  for (const site of settings.sites) {
    const group = site.groupId ? groups.get(site.groupId) : undefined;
    const limit = effectiveLimit(site.minutes, group, settings.sharedLimitsEnabled);
    if (limit.minutes === null) continue;
    const domain = registrableDomain(site.domain);
    if (limit.source === 'individual') {
      rules.push({ key: siteKey(site.domain), minutes: limit.minutes, domains: [domain] });
    } else if (group) {
      // Two entries of one site (`youtube.com`, `m.youtube.com`) count its time once.
      const domains = groupDomains.get(group.id) ?? new Set<string>();
      domains.add(domain);
      groupDomains.set(group.id, domains);
    }
  }
  for (const [id, domains] of groupDomains) {
    rules.push({ key: groupKey(id), minutes: groups.get(id)?.minutes ?? 0, domains: [...domains] });
  }
  return rules;
}

/**
 * The stricter of two rule sets: every rule of either, and where both have
 * the same limit, the lower minutes over the domains of both.
 */
export function stricterRules(a: readonly LimitRule[], b: readonly LimitRule[]): LimitRule[] {
  const byKey = new Map<string, LimitRule>();
  for (const rule of [...a, ...b]) {
    const prev = byKey.get(rule.key);
    byKey.set(
      rule.key,
      prev
        ? {
            key: rule.key,
            minutes: Math.min(prev.minutes, rule.minutes),
            domains: [...new Set([...prev.domains, ...rule.domains])],
          }
        : { ...rule, domains: [...rule.domains] },
    );
  }
  return [...byKey.values()];
}

/** Time counted toward `rule`, in the unit of `byDomain`. */
export function ruleUsage(rule: LimitRule, byDomain: ReadonlyMap<string, number>): number {
  return rule.domains.reduce((sum, domain) => sum + (byDomain.get(domain) ?? 0), 0);
}

/**
 * Smallest time left across `rules`, in minutes (never below zero), or null
 * when there are none. Limits in `exhausted` have none left.
 */
export function minutesLeft(
  rules: readonly LimitRule[],
  minutesByDomain: ReadonlyMap<string, number>,
  exhausted: readonly string[] = [],
): number | null {
  if (rules.length === 0) return null;
  const left = rules.map((r) => (exhausted.includes(r.key) ? 0 : r.minutes - ruleUsage(r, minutesByDomain)));
  return Math.max(0, Math.min(...left));
}

/** Smallest time left today across every limit in `settings`, in minutes, or null when no limit applies. */
export function minutesRemainingToday(settings: LimitSettings, minutesByDomain: ReadonlyMap<string, number>): number | null {
  return minutesLeft(limitRules(settings), minutesByDomain);
}
