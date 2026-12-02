/**
 * Attention Guard's state for the current day, shared between the background
 * (which computes and saves it) and the guard content script (which reads it
 * on every page load to decide whether to block the page).
 *
 * The content script runs on every site, so this module must stay small:
 * no `tldts`, no React. Domain grouping and limit math live in `evaluate.ts`,
 * which only the background loads.
 */
import { normalizeGuardSettings, type GuardSettings } from '../settings/guard';

/** `browser.storage.local` key of the saved `GuardState`. */
export const GUARD_STATE_KEY = 'guard.state';

export type GuardMode = GuardSettings['mode'];

/** The limits in force for one day: the guard settings as they were at the daily reset. */
export type GuardLimits = Pick<GuardSettings, 'sharedLimitsEnabled' | 'groups' | 'sites'>;

/** A domain that is blocked right now, and the limit that blocks it. */
export interface BlockedSite {
  /** Registrable domain, as usage is grouped (see `utils/tracking/domain.ts`). Subdomains are blocked too. */
  domain: string;
  /** The used-up limit: `site:<domain>` for an individual limit, `group:<id>` for a shared one. */
  key: string;
}

export interface GuardState {
  version: 1;
  /** The stats day this state is for ("YYYY-MM-DD"; days start at `resetHour`). */
  day: string;
  /** Hour the day starts at, 0–23. */
  resetHour: number;
  /** When `day` ends (the next daily reset), in epoch ms. Nothing is blocked from then on. */
  resetsAt: number;
  /** Today's limits, copied from the settings at the reset. Edits made during the day apply tomorrow. */
  limits: GuardLimits;
  /** Keys of the limits that ran out today. Once a limit runs out it stays out until the reset. */
  exhausted: string[];
  /** Keys of the limits whose block was dismissed today (Light mode only). */
  dismissed: string[];
  /** The guard's on/off switch and mode, as currently set. */
  enabled: boolean;
  mode: GuardMode;
  /** Derived: domains blocked right now. Empty while the guard is off. */
  blocked: BlockedSite[];
}

/** Messages the guard content script sends to the background. */
export type GuardMessage =
  /** Close the Light overlay: lifts the block of limit `key` until the reset. */
  | { type: 'guard:dismiss'; key: string }
  /** Leave the blocked site: closes the sender's tab. */
  | { type: 'guard:exit' }
  /** The overlay's fonts, which a content script cannot load from the extension itself. */
  | { type: 'guard:fonts' };

/** A font file sent to the content script, as base64 WOFF2. */
export interface GuardFont {
  weight: string;
  data: string;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((s): s is string => typeof s === 'string') : []);

/** Returns the saved state if it is valid, otherwise null. */
export function restoreGuardState(value: unknown): GuardState | null {
  if (!isObject(value) || value.version !== 1) return null;
  const { day, resetHour, resetsAt, mode } = value;
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  if (typeof resetHour !== 'number' || !Number.isInteger(resetHour) || resetHour < 0 || resetHour > 23) return null;
  if (typeof resetsAt !== 'number' || !Number.isFinite(resetsAt)) return null;
  const { sharedLimitsEnabled, groups, sites } = normalizeGuardSettings(value.limits);
  const blocked = Array.isArray(value.blocked)
    ? value.blocked.filter(isObject).flatMap((b) =>
        typeof b.domain === 'string' && b.domain && typeof b.key === 'string' ? [{ domain: b.domain, key: b.key }] : [],
      )
    : [];
  return {
    version: 1,
    day,
    resetHour,
    resetsAt,
    limits: { sharedLimitsEnabled, groups, sites },
    exhausted: strings(value.exhausted),
    dismissed: strings(value.dismissed),
    enabled: value.enabled === true,
    mode: mode === 'aggressive' ? 'aggressive' : 'light',
    blocked,
  };
}

/** Lowercases a hostname and drops IPv6 brackets and a trailing dot, as `parseTrackedUrl` does. */
export function normalizeHost(hostname: string): string {
  return hostname
    .toLowerCase()
    .replace(/^\[(.*)\]$/, '$1')
    .replace(/\.$/, '');
}

/** True when `hostname` is `domain` or one of its subdomains. */
export function hostMatches(hostname: string, domain: string): boolean {
  const host = normalizeHost(hostname);
  return host === domain || host.endsWith(`.${domain}`);
}

/** The block that applies to a page on `hostname` at `now`, or null when the page may be used. */
export function findBlock(state: GuardState | null, hostname: string, now: number): BlockedSite | null {
  if (!state || !state.enabled || now >= state.resetsAt) return null;
  return state.blocked.find((b) => hostMatches(hostname, b.domain)) ?? null;
}

/** The overlay's reset line: "after midnight", "at noon", "at 4 AM". */
export function resetText(resetHour: number): string {
  if (resetHour === 0) return 'The usage limit will reset after midnight';
  if (resetHour === 12) return 'The usage limit will reset at noon';
  const hour = resetHour % 12 || 12;
  return `The usage limit will reset at ${hour} ${resetHour < 12 ? 'AM' : 'PM'}`;
}
