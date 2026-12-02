/**
 * Mock data for the full-page dashboard. The UI is not wired to the tracking
 * backend (`utils/tracking/`) yet; the "This month" values match the WebStats
 * design (November, 110h).
 */
import { guardSettings, homeData, rangeOptions, type RangeKey } from './mock-data';

export { rangeOptions, type RangeKey };

/** Chart colors from the full-page design: primary, secondary, accent, muted. */
export const dashboardColors = {
  current: '#33BBFF',
  previous: '#A78BFA',
  slices: ['#33BBFF', '#A78BFA', '#FFEE33', '#BDBDBD'],
} as const;

export interface ActivityPoint {
  /** Short axis label, such as "21 Nov" or "3 PM". */
  label: string;
  /** Long label for the tooltip, such as "21 November". */
  longLabel: string;
  minutes: number;
}

export interface DashboardData {
  /** Lowercase range name used in sentences, such as "this month". */
  rangeLabel: string;
  /** The period compared against, such as "last month". */
  previousLabel: string;
  /** "Daily browsing time · 1–30 November". */
  activitySubtitle: string;
  /** Unit of one activity point, used by the average card ("day" or "hour"). */
  pointUnit: 'day' | 'hour' | 'month';
  /** Browsing time per point in the current period. */
  activity: ActivityPoint[];
  /** Browsing time per point in the previous period, aligned by index. */
  previousActivity: number[];
  /** Point to highlight when the chart first appears (the design shows 21 Nov). */
  highlightIndex: number;
  /** Time on the top four websites, in minutes. */
  topSites: { name: string; minutes: number }[];
  /** Visit counts for the top six websites. */
  mostVisited: { name: string; visits: number }[];
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const hours = (h: number) => h * 60;

function hourLabel(hour: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  return `${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`;
}

const novemberThis = [
  153, 140, 131, 128, 165, 189, 195, 177, 220, 256, 268, 226, 195, 189, 214, 268, 293, 268, 214, 214,
  326, 293, 268, 238, 207, 262, 281, 238, 195, 189,
];
const octoberLast = [
  178, 194, 188, 182, 212, 241, 253, 235, 259, 276, 270, 241, 235, 253, 282, 306, 294, 259, 253, 270,
  294, 317, 294, 259, 241, 270, 306, 282, 241, 235,
];
const weekDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const weekDates = [23, 24, 25, 26, 27, 28, 29];
const yesterdayHourly = [0, 0, 0, 2, 4, 9, 12, 14, 11, 18, 20, 15, 17, 14, 20, 22, 18, 12, 8, 6, 4, 3, 2, 1];
const year2026 = [5760, 5280, 6240, 5940, 6720, 7080, 7260, 7560, 6480, 7620, 6600];
const year2025 = [4920, 4800, 5460, 5700, 6060, 5940, 6480, 6780, 5820, 6240, 6120];

export const dashboardData: Record<RangeKey, DashboardData> = {
  today: {
    rangeLabel: 'today',
    previousLabel: 'yesterday',
    activitySubtitle: 'Hourly browsing time · Today',
    pointUnit: 'hour',
    activity: homeData.hourlyMinutes.map((minutes, hour) => ({
      label: hourLabel(hour),
      longLabel: hourLabel(hour),
      minutes,
    })),
    previousActivity: yesterdayHourly,
    highlightIndex: 15,
    topSites: [
      { name: 'Instagram', minutes: 80 },
      { name: 'YouTube', minutes: 58 },
      { name: 'GitHub', minutes: 42 },
      { name: 'Reddit', minutes: 14 },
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
    rangeLabel: 'this week',
    previousLabel: 'last week',
    activitySubtitle: 'Daily browsing time · 23–29 November',
    pointUnit: 'day',
    activity: [199, 228, 240, 187, 269, 304, 193].map((minutes, i) => ({
      label: weekDays[i] ?? '',
      longLabel: `${weekDays[i]}, ${weekDates[i]} November`,
      minutes,
    })),
    previousActivity: [218, 242, 267, 236, 255, 339, 273],
    highlightIndex: 5,
    topSites: [
      { name: 'YouTube', minutes: hours(9) },
      { name: 'Instagram', minutes: hours(7) },
      { name: 'GitHub', minutes: hours(5) },
      { name: 'Reddit', minutes: hours(3) },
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
    rangeLabel: 'this month',
    previousLabel: 'last month',
    activitySubtitle: 'Daily browsing time · 1–30 November',
    pointUnit: 'day',
    activity: novemberThis.map((minutes, i) => ({
      label: `${i + 1} Nov`,
      longLabel: `${i + 1} November`,
      minutes,
    })),
    previousActivity: octoberLast,
    highlightIndex: 20,
    topSites: [
      { name: 'YouTube', minutes: hours(40) },
      { name: 'Instagram', minutes: hours(30) },
      { name: 'GitHub', minutes: hours(20) },
      { name: 'Reddit', minutes: hours(10) },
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
    rangeLabel: 'this year',
    previousLabel: 'last year',
    activitySubtitle: 'Monthly browsing time · January–November 2026',
    pointUnit: 'month',
    activity: year2026.map((minutes, i) => ({
      label: (MONTHS[i] ?? '').slice(0, 3),
      longLabel: `${MONTHS[i]} 2026`,
      minutes,
    })),
    previousActivity: year2025,
    highlightIndex: 9,
    topSites: [
      { name: 'YouTube', minutes: hours(420) },
      { name: 'Instagram', minutes: hours(310) },
      { name: 'GitHub', minutes: hours(260) },
      { name: 'Reddit', minutes: hours(120) },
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

export interface DashboardSummary {
  totalMinutes: number;
  previousTotalMinutes: number;
  /** Percent change against the previous period, or null when it had no data. */
  changePercent: number | null;
  /** Average per active point (day, hour or month with any browsing). */
  averageMinutes: number;
  activePoints: number;
  totalVisits: number;
  topVisited: { name: string; visits: number } | null;
}

/** Derives the summary cards from a range's data. */
export function summarize(data: DashboardData): DashboardSummary {
  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  const totalMinutes = sum(data.activity.map((p) => p.minutes));
  const previousTotalMinutes = sum(data.previousActivity);
  const activePoints = data.activity.filter((p) => p.minutes > 0).length;
  const topVisited = data.mostVisited.reduce<DashboardSummary['topVisited']>(
    (best, s) => (best == null || s.visits > best.visits ? s : best),
    null,
  );
  return {
    totalMinutes,
    previousTotalMinutes,
    changePercent:
      previousTotalMinutes > 0 ? ((totalMinutes - previousTotalMinutes) / previousTotalMinutes) * 100 : null,
    averageMinutes: activePoints > 0 ? totalMinutes / activePoints : 0,
    activePoints,
    totalVisits: sum(data.mostVisited.map((s) => s.visits)),
    topVisited,
  };
}

/** Attention Guard card in the sidebar. */
export const sidebarGuard = { active: guardSettings.enabled };

export const repositoryUrl = 'https://github.com/Arik-Ahnaf/WebStats';
