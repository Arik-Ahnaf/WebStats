/**
 * Attention Guard's rules, as pure functions over the day's state, the
 * settings and today's usage. The background service (`service.ts`) feeds
 * them; tests feed them a fake clock.
 *
 * - Today's limits are copied from the settings when the day starts (the
 *   first evaluation after the daily reset). During the day the stricter of
 *   that copy and the current settings applies: a new or lowered limit counts
 *   at once, while raising, removing or turning off a limit waits for the
 *   next reset, so a block cannot be undone by editing limits. The guard's
 *   on/off switch applies at once. Its mode follows the same rule: moving to
 *   Aggressive applies at once, moving back to Light waits for the next reset.
 * - A site's individual limit counts that site's time; a group's shared limit
 *   counts the combined time of the group's sites that fall back to it (see
 *   `effectiveLimit`). Sites are matched to usage by registrable domain, so a
 *   limit on `youtube.com` covers `m.youtube.com` too.
 * - A limit that runs out stays out until the reset, and every site under it
 *   is blocked. In Light mode the block of one limit can be dismissed, which
 *   lifts it until the reset; in Aggressive mode it cannot.
 */
import { limitRules, ruleUsage, stricterRules, type LimitRule } from '../limits';
import { addDays, currentStatsDate } from '../tracking/local-time';
import type { GuardSettings } from '../settings/guard';
import { hostMatches, type BlockedSite, type GuardLimits, type GuardState } from './state';

const MINUTE_MS = 60_000;

/** A copy of the limits in the settings, to keep for the day. */
export function limitsOf(settings: GuardSettings): GuardLimits {
  return structuredClone({
    sharedLimitsEnabled: settings.sharedLimitsEnabled,
    groups: settings.groups,
    sites: settings.sites,
  });
}

/** The rules in force today: the stricter of the day's copy of the limits and the current settings. */
export function todaysRules(limits: GuardLimits, settings: GuardSettings): LimitRule[] {
  return stricterRules(limitRules(limits), limitRules(settings));
}

/** When the stats day `day` starts, in epoch ms: `resetHour` local time on that date. */
export function dayStartsAt(day: string, resetHour: number): number {
  const [y = 1970, m = 1, d = 1] = day.split('-').map(Number);
  // A reset hour skipped by a DST change resolves to the first hour after it.
  return new Date(y, m - 1, d, resetHour).getTime();
}

/** When the stats day `day` ends: the next daily reset. */
export function nextResetAt(day: string, resetHour: number): number {
  return dayStartsAt(addDays(day, 1), resetHour);
}

export interface GuardInput {
  now: number;
  resetHour: number;
  /** The guard settings as currently stored. */
  settings: GuardSettings;
  /** Time spent today (the stats day containing `now`) per registrable domain, in ms. */
  usage: ReadonlyMap<string, number>;
}

/** The stats day `now` falls in, and the limits in force on it. */
export function todaysLimits(
  prev: GuardState | null,
  now: number,
  resetHour: number,
  settings: GuardSettings,
): { day: string; limits: GuardLimits; carried: boolean } {
  const day = currentStatsDate(now, resetHour);
  const carried = prev !== null && prev.day === day && prev.resetHour === resetHour;
  return { day, limits: carried ? prev.limits : limitsOf(settings), carried };
}

/** Advances the guard to `input.now`: starts a new day if one began, and blocks limits that ran out. */
export function evaluateGuard(prev: GuardState | null, input: GuardInput): GuardState {
  const { now, resetHour, settings, usage } = input;
  const { day, limits, carried } = todaysLimits(prev, now, resetHour, settings);
  const exhausted = new Set(carried && prev ? prev.exhausted : []);
  const dismissed = carried && prev ? [...prev.dismissed] : [];
  const rules = todaysRules(limits, settings);

  for (const rule of rules) {
    if (ruleUsage(rule, usage) >= rule.minutes * MINUTE_MS) exhausted.add(rule.key);
  }

  const blocked: BlockedSite[] = [];
  if (settings.enabled) {
    for (const rule of rules) {
      if (!exhausted.has(rule.key) || dismissed.includes(rule.key)) continue;
      for (const domain of rule.domains) blocked.push({ domain, key: rule.key });
    }
  }

  return {
    version: 1,
    day,
    resetHour,
    resetsAt: nextResetAt(day, resetHour),
    limits,
    exhausted: [...exhausted].sort(),
    dismissed,
    enabled: settings.enabled,
    mode: carried && prev?.mode === 'aggressive' ? 'aggressive' : settings.mode,
    blocked,
  };
}

/**
 * Dismisses the Light overlay of limit `key` on a page at `hostname`. Returns
 * the new state, or null when that is not allowed: the guard is in Aggressive
 * mode, or that limit does not block the page.
 */
export function dismissBlock(state: GuardState | null, key: string, hostname: string, now: number): GuardState | null {
  if (!state || !state.enabled || state.mode !== 'light' || now >= state.resetsAt) return null;
  if (!state.blocked.some((b) => b.key === key && hostMatches(hostname, b.domain))) return null;
  return {
    ...state,
    dismissed: [...state.dismissed, key],
    blocked: state.blocked.filter((b) => b.key !== key),
  };
}

/** True while time on `domain` (a registrable domain) should not be counted because the guard blocks it. */
export function isDomainBlocked(state: GuardState | null, domain: string, now: number): boolean {
  if (!state || !state.enabled || now >= state.resetsAt) return false;
  return state.blocked.some((b) => hostMatches(domain, b.domain));
}

/** True when time on `domain` today can still use up one of today's limits. */
export function canExhaust(rules: readonly LimitRule[], exhausted: readonly string[], domain: string): boolean {
  return rules.some((r) => !exhausted.includes(r.key) && r.domains.includes(domain));
}
