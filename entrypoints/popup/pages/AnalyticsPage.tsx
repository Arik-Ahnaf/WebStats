import { useState } from 'react';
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
import { formatCompactDuration } from '@/utils/format';
import { analyticsData, rangeOptions, type RangeKey } from '@/utils/mock-data';
import styles from './AnalyticsPage.module.css';

function openDashboard() {
  void browser.tabs.create({ url: browser.runtime.getURL('/dashboard.html') });
}

export function AnalyticsPage() {
  const [range, setRange] = useState<RangeKey>('month');
  const data = analyticsData[range];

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

      <Card
        className={styles.card}
        title="Time spent by website"
        subtitle={`Top ${data.topSites.length} websites · ${data.rangeLabel}`}
      >
        <div className={styles.donutRow}>
          <DonutChart slices={data.topSites} caption={`Top ${data.topSites.length} total`} />
          <ChartLegend
            items={data.topSites.map((s) => ({
              name: s.name,
              value: formatCompactDuration(s.minutes),
              color: s.color,
            }))}
          />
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
          <BarList items={data.mostVisited.map((s) => ({ name: s.name, value: s.visits }))} />
        </div>
      </Card>

      <PrimaryButton className={styles.button} icon={externalLinkIcon} onClick={openDashboard}>
        View data
      </PrimaryButton>
    </div>
  );
}
