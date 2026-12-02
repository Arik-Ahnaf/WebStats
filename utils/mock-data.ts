/**
 * Mock data for the UI. The UI is not wired to the tracking backend
 * (`utils/tracking/`) yet; these values match the WebStats design so the
 * popup can be reviewed against it.
 */

export const colors = {
  primary: '#33BBFF',
  secondary: '#A78BFA',
  accent: '#FFEE33',
  teal: '#2DD4BF',
} as const;

export interface SiteUsage {
  name: string;
  minutes: number;
}

export interface HomeData {
  /** Minutes browsed in each hour of the day, index 0 = 12 AM. */
  hourlyMinutes: number[];
  /** Percent change against yesterday's total. */
  changeVsYesterday: number;
  topSites: SiteUsage[];
  guard: { active: boolean; minutesRemaining: number };
}

export const homeData: HomeData = {
  hourlyMinutes: [0, 0, 3, 5, 3, 7, 9, 15, 9, 21, 16, 12, 19, 10, 21, 25, 15, 9, 5, 0, 0, 0, 0, 0],
  changeVsYesterday: -12,
  topSites: [
    { name: 'Instagram', minutes: 80 },
    { name: 'YouTube', minutes: 58 },
    { name: 'GitHub', minutes: 42 },
  ],
  guard: { active: true, minutesRemaining: 10 },
};

export type RangeKey = 'today' | 'week' | 'month' | 'year';

export const rangeOptions: { value: RangeKey; label: string }[] = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
];

export interface DonutSlice {
  name: string;
  minutes: number;
  color: string;
}

export interface TrendPoint {
  label: string;
  minutes: number;
}

export interface SiteVisits {
  name: string;
  visits: number;
}

export interface AnalyticsData {
  rangeLabel: string;
  trendTitle: string;
  trendSubtitle: string;
  topSites: DonutSlice[];
  trend: TrendPoint[];
  mostVisited: SiteVisits[];
}

const h = (hours: number) => hours * 60;

export const analyticsData: Record<RangeKey, AnalyticsData> = {
  today: {
    rangeLabel: 'Today',
    trendTitle: 'Daily browsing time',
    trendSubtitle: 'Last 4 days',
    topSites: [
      { name: 'Instagram', minutes: 80, color: colors.primary },
      { name: 'YouTube', minutes: 58, color: colors.secondary },
      { name: 'GitHub', minutes: 42, color: colors.teal },
      { name: 'Reddit', minutes: 14, color: colors.accent },
    ],
    trend: [
      { label: 'Thu', minutes: h(4.5) },
      { label: 'Fri', minutes: h(3.2) },
      { label: 'Sat', minutes: h(3.9) },
      { label: 'Sun', minutes: h(3.4) },
    ],
    mostVisited: [
      { name: 'Google', visits: 31 },
      { name: 'YouTube', visits: 24 },
      { name: 'Instagram', visits: 19 },
      { name: 'GitHub', visits: 15 },
      { name: 'ChatGPT', visits: 9 },
      { name: 'Reddit', visits: 6 },
    ],
  },
  week: {
    rangeLabel: 'This week',
    trendTitle: 'Weekly browsing time',
    trendSubtitle: 'Last 4 weeks',
    topSites: [
      { name: 'YouTube', minutes: h(9), color: colors.primary },
      { name: 'Instagram', minutes: h(7), color: colors.secondary },
      { name: 'GitHub', minutes: h(5), color: colors.teal },
      { name: 'Reddit', minutes: h(3), color: colors.accent },
    ],
    trend: [
      { label: 'Nov 2', minutes: h(24) },
      { label: 'Nov 9', minutes: h(28) },
      { label: 'Nov 16', minutes: h(31) },
      { label: 'Nov 23', minutes: h(26) },
    ],
    mostVisited: [
      { name: 'YouTube', visits: 61 },
      { name: 'Google', visits: 55 },
      { name: 'Instagram', visits: 47 },
      { name: 'GitHub', visits: 36 },
      { name: 'Reddit', visits: 22 },
      { name: 'ChatGPT', visits: 18 },
    ],
  },
  month: {
    rangeLabel: 'This month',
    trendTitle: 'Monthly browsing time',
    trendSubtitle: 'Last 4 months',
    topSites: [
      { name: 'YouTube', minutes: h(40), color: colors.primary },
      { name: 'Instagram', minutes: h(30), color: colors.secondary },
      { name: 'GitHub', minutes: h(20), color: colors.teal },
      { name: 'Reddit', minutes: h(10), color: colors.accent },
    ],
    trend: [
      { label: 'Aug', minutes: h(80) },
      { label: 'Sep', minutes: h(100) },
      { label: 'Oct', minutes: h(127) },
      { label: 'Nov', minutes: h(110) },
    ],
    mostVisited: [
      { name: 'YouTube', visits: 248 },
      { name: 'Google', visits: 214 },
      { name: 'Instagram', visits: 182 },
      { name: 'GitHub', visits: 143 },
      { name: 'Reddit', visits: 96 },
      { name: 'ChatGPT', visits: 75 },
    ],
  },
  year: {
    rangeLabel: 'This year',
    trendTitle: 'Yearly browsing time',
    trendSubtitle: 'Last 4 years',
    topSites: [
      { name: 'YouTube', minutes: h(420), color: colors.primary },
      { name: 'Instagram', minutes: h(310), color: colors.secondary },
      { name: 'GitHub', minutes: h(260), color: colors.teal },
      { name: 'Reddit', minutes: h(120), color: colors.accent },
    ],
    trend: [
      { label: '2023', minutes: h(980) },
      { label: '2024', minutes: h(1150) },
      { label: '2025', minutes: h(1240) },
      { label: '2026', minutes: h(1190) },
    ],
    mostVisited: [
      { name: 'Google', visits: 2810 },
      { name: 'YouTube', visits: 2650 },
      { name: 'Instagram', visits: 2105 },
      { name: 'GitHub', visits: 1730 },
      { name: 'Reddit', visits: 1012 },
      { name: 'ChatGPT', visits: 864 },
    ],
  },
};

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

export const guardSettings: GuardSettings = {
  enabled: true,
  mode: 'light',
  sharedLimitsEnabled: true,
  groups: [{ id: 'socials', name: 'Socials', minutes: 60, enabled: true }],
  sites: [
    { domain: 'instagram.com', minutes: 30, groupId: null },
    { domain: 'facebook.com', minutes: null, groupId: 'socials' },
    { domain: 'x.com', minutes: 20, groupId: 'socials' },
  ],
};

/** Group names offered as suggestions when creating a group. */
export const groupSuggestions = ['Socials', 'Video', 'News', 'Shopping', 'Gaming', 'Work'];

// Settings page

export type ThemeKey = 'dark' | 'light' | 'system';

export const themeOptions: { value: ThemeKey; label: string }[] = [
  { value: 'dark', label: 'Dark' },
  { value: 'light', label: 'Light' },
  { value: 'system', label: 'Match system' },
];

export interface AppSettings {
  trackingEnabled: boolean;
  theme: ThemeKey;
  /** Domains that are never tracked. */
  excludedSites: string[];
}

export const appSettings: AppSettings = {
  trackingEnabled: true,
  theme: 'dark',
  excludedSites: ['gmail.com', 'github.com'],
};
