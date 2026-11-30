import { Card } from '@/components/Card';
import { GuardStatus } from '@/components/GuardStatus';
import { Header } from '@/components/Header';
import { HourlyChart } from '@/components/HourlyChart';
import { SectionHeader } from '@/components/SectionHeader';
import { SiteUsageRow } from '@/components/SiteUsageRow';
import { formatDuration, formatPercentChange } from '@/utils/format';
import { homeData } from '@/utils/mock-data';
import styles from './HomePage.module.css';

interface HomePageProps {
  onViewAll: () => void;
  onOpenGuard: () => void;
}

export function HomePage({ onViewAll, onOpenGuard }: HomePageProps) {
  const { hourlyMinutes, changeVsYesterday, topSites, guard } = homeData;
  const total = hourlyMinutes.reduce((sum, m) => sum + m, 0);
  const topMinutes = Math.max(...topSites.map((s) => s.minutes));

  return (
    <div className={styles.page}>
      <Header right="Today" />

      <Card className={styles.summary}>
        <p className={styles.label}>Total browsing time</p>
        <div className={styles.statRow}>
          <span className={styles.stat}>{formatDuration(total)}</span>
          <span className={styles.change}>{formatPercentChange(changeVsYesterday)} vs. yesterday</span>
        </div>
        <HourlyChart minutesByHour={hourlyMinutes} />
      </Card>

      <div className={styles.section}>
        <SectionHeader title="Top websites" actionLabel="View all" onAction={onViewAll} />
        <div className={styles.rows}>
          {topSites.map((site) => (
            <SiteUsageRow key={site.name} name={site.name} minutes={site.minutes} maxMinutes={topMinutes} />
          ))}
        </div>
      </div>

      <div className={styles.guard}>
        <GuardStatus active={guard.active} minutesRemaining={guard.minutesRemaining} onClick={onOpenGuard} />
      </div>
    </div>
  );
}
