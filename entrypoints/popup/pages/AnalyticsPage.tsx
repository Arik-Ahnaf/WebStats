import { usePalette } from '@/hooks/useTheme';
import { useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import analyticsIcon from '@/assets/icons/analytics-title.svg';
import externalLinkIcon from '@/assets/icons/external-link.svg';
import { BarList } from '@/components/BarList';
import { Card } from '@/components/Card';
import { ChartLegend } from '@/components/ChartLegend';
import { DonutChart } from '@/components/DonutChart';
import { Dropdown } from '@/components/Dropdown';
import { Header } from '@/components/Header';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TrendChart } from '@/components/TrendChart';
import { useUsage } from '@/hooks/useUsage';
import { formatCompactDuration } from '@/utils/format';
import { rangeOptions, type RangeKey } from '@/utils/stats/periods';
import { analyticsSpan, buildAnalyticsData } from '@/utils/stats/views';
import styles from './AnalyticsPage.module.css';

/** Donut colors in rank order: primary, secondary, teal, accent. */

function openDashboard() {
  void browser.tabs.create({ url: browser.runtime.getURL('/dashboard.html') });
}

export function AnalyticsPage() {
  const [range, setRange] = useState<RangeKey>('month');
  const usage = useUsage(range, (clock) => analyticsSpan(range, clock));
  const data = useMemo(() => (usage ? buildAnalyticsData(range, usage.records, usage.clock) : null), [range, usage]);
  const palette = usePalette();
  const slices = useMemo(
    () => {
      const colors = [palette.primary, palette.secondary, palette.teal, palette.accent];
      return data?.topSites.map((s, i) => ({ ...s, color: colors[i % colors.length] ?? palette.primary })) ?? [];
    },
    [data, palette],
  );

  return (
    <div className={styles.page}>
      <Header />

      <div className={styles.titleRow}>
        <img src={analyticsIcon} width={20} height={18} alt="" />
        <h1 className={styles.title}>Analytics</h1>
        <div className={styles.range}>
          <Dropdown value={range} options={rangeOptions} onChange={setRange} aria-label="Date range" />
        </div>
      </div>

      {data && (
        <>
          <Card
            className={styles.card}
            title="Time spent by website"
            subtitle={`Top ${slices.length} websites · ${data.rangeLabel}`}
          >
            <div className={styles.donutRow}>
              <DonutChart slices={slices} caption={`Top ${slices.length} total`} />
              {slices.length > 0 ? (
                <ChartLegend
                  items={slices.map((s) => ({ name: s.name, value: formatCompactDuration(s.minutes), color: s.color }))}
                />
              ) : (
                <p className={styles.empty}>No browsing recorded yet.</p>
              )}
            </div>
          </Card>

          <Card className={`${styles.card} ${styles.trendCard}`} title={data.trendTitle} subtitle={data.trendSubtitle}>
            <div className={styles.trend}>
              <TrendChart points={data.trend} />
            </div>
          </Card>

          <Card
            className={`${styles.card} ${styles.visitsCard}`}
            title="Most visited websites"
            subtitle={`Top ${data.mostVisited.length} websites · Visit count`}
          >
            <div className={styles.bars}>
              {data.mostVisited.length > 0 ? (
                <BarList items={data.mostVisited.map((s) => ({ name: s.name, value: s.visits }))} />
              ) : (
                <p className={styles.empty}>No visits recorded yet.</p>
              )}
            </div>
          </Card>
        </>
      )}

      <PrimaryButton className={styles.button} icon={externalLinkIcon} onClick={openDashboard}>
        View data
      </PrimaryButton>
    </div>
  );
}
