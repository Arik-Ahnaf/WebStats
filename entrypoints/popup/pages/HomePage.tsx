import { useMemo } from 'react';
import { Card } from '@/components/Card';
import { GuardStatus } from '@/components/GuardStatus';
import { Header } from '@/components/Header';
import { HourlyChart } from '@/components/HourlyChart';
import { SectionHeader } from '@/components/SectionHeader';
import { SiteUsageRow } from '@/components/SiteUsageRow';
import { useStoredSettings } from '@/hooks/useStoredSettings';
import { useUsage } from '@/hooks/useUsage';
import { formatDuration, formatPercentChange } from '@/utils/format';
import { todaysRules } from '@/utils/guard/evaluate';
import { restoreGuardState } from '@/utils/guard/state';
import { limitRules, minutesLeft } from '@/utils/limits';
import { normalizeGuardSettings } from '@/utils/settings/guard';
import { guardSettingsItem, guardStateItem } from '@/utils/settings/items';
import { buildHomeData, homeSpan } from '@/utils/stats/views';
import styles from './HomePage.module.css';

interface HomePageProps {
  onViewAll: () => void;
  onOpenGuard: () => void;
}

export function HomePage({ onViewAll, onOpenGuard }: HomePageProps) {
  const usage = useUsage('home', homeSpan);
  const [guard] = useStoredSettings(guardSettingsItem, normalizeGuardSettings);
  const [guardToday] = useStoredSettings(guardStateItem, restoreGuardState);
  const data = useMemo(() => (usage ? buildHomeData(usage.records, usage.clock) : null), [usage]);
  if (!data || !guard || !usage) return null;

  // The limits in force today, as the guard applies them (see `utils/guard/evaluate.ts`).
  const today = guardToday?.day === usage.clock.today ? guardToday : null;
  const rules = today ? todaysRules(today.limits, guard) : limitRules(guard);
  const minutesRemaining = minutesLeft(rules, data.minutesByDomain, today?.exhausted);

  const { totalMinutes, hourlyMinutes, changeVsYesterday, topSites } = data;
  const topMinutes = Math.max(0, ...topSites.map((s) => s.minutes));

  return (
    <div className={styles.page}>
      <Header right="Today" />

      <Card className={styles.summary}>
        <p className={styles.label}>Total browsing time</p>
        <div className={styles.statRow}>
          <span className={styles.stat}>{formatDuration(totalMinutes)}</span>
          <span className={styles.change}>
            {changeVsYesterday === null
              ? 'No data for yesterday'
              : `${formatPercentChange(changeVsYesterday)} vs. yesterday`}
          </span>
        </div>
        <HourlyChart minutesByHour={hourlyMinutes} />
      </Card>

      <div className={styles.section}>
        <SectionHeader title="Top websites" actionLabel="View all" onAction={onViewAll} />
        <div className={styles.rows}>
          {topSites.length === 0 && <p className={styles.empty}>No browsing recorded yet today.</p>}
          {topSites.map((site) => (
            <SiteUsageRow key={site.name} name={site.name} minutes={site.minutes} maxMinutes={topMinutes} />
          ))}
        </div>
      </div>

      <div className={styles.guard}>
        <GuardStatus
          active={guard.enabled}
          minutesRemaining={minutesRemaining}
          onClick={onOpenGuard}
        />
      </div>
    </div>
  );
}
