/**
 * Attention Guard settings as the Guard page edits them. Stored in
 * `browser.storage.local` under `settings.guard` (see `items.ts`).
 */

export interface GuardGroup {
  id: string;
  name: string;
  minutes: number;
  enabled: boolean;
}

export interface GuardSite {
  domain: string;
  /** Individual daily limit in minutes. It overrides the group limit; null uses the group's. */
  minutes: number | null;
  groupId: string | null;
}

export interface GuardSettings {
  enabled: boolean;
  mode: 'light' | 'aggressive';
  sharedLimitsEnabled: boolean;
  groups: GuardGroup[];
  sites: GuardSite[];
}

export const DEFAULT_GUARD_SETTINGS: GuardSettings = {
  enabled: true,
  mode: 'light',
  sharedLimitsEnabled: true,
  groups: [],
  sites: [],
};

/** Group names offered as suggestions when creating a group. */
export const groupSuggestions = ['Socials', 'Video', 'News', 'Shopping', 'Gaming', 'Work'];

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';
const positive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Fills in defaults and drops malformed entries, so partial or old stored settings still work. */
export function normalizeGuardSettings(value: unknown): GuardSettings {
  const v = isObject(value) ? value : {};
  const d = DEFAULT_GUARD_SETTINGS;
  const groups: GuardGroup[] = Array.isArray(v.groups)
    ? v.groups.filter(isObject).flatMap((g) =>
        typeof g.id === 'string' && typeof g.name === 'string' && positive(g.minutes)
          ? [{ id: g.id, name: g.name, minutes: g.minutes, enabled: g.enabled !== false }]
          : [],
      )
    : [];
  const groupIds = new Set(groups.map((g) => g.id));
  const sites: GuardSite[] = Array.isArray(v.sites)
    ? v.sites.filter(isObject).flatMap((s) => {
        if (typeof s.domain !== 'string' || !s.domain) return [];
        const groupId = typeof s.groupId === 'string' && groupIds.has(s.groupId) ? s.groupId : null;
        const minutes = positive(s.minutes) ? s.minutes : null;
        // A site needs its own limit or a group to fall back to.
        if (minutes === null && groupId === null) return [];
        return [{ domain: s.domain, minutes, groupId }];
      })
    : [];
  return {
    enabled: typeof v.enabled === 'boolean' ? v.enabled : d.enabled,
    mode: v.mode === 'aggressive' || v.mode === 'light' ? v.mode : d.mode,
    sharedLimitsEnabled: typeof v.sharedLimitsEnabled === 'boolean' ? v.sharedLimitsEnabled : d.sharedLimitsEnabled,
    groups,
    sites,
  };
}
