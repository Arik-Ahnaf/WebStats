import { usePalette } from '@/hooks/useTheme';
import { useMemo, useState } from 'react';
import { browser } from 'wxt/browser';
import analyticsIcon from '@/assets/icons/analytics-title.svg';
import externalLinkIcon from '@/assets/icons/external-link.svg';
import { BarList } from '@/components/BarList';
import { Card } from '@/components/Card';
import { ConfirmDialog } from '@/components/ConfirmDialog';
import { ChartLegend } from '@/components/ChartLegend';
import { DonutChart } from '@/components/DonutChart';
import { Dropdown } from '@/components/Dropdown';
import { Header } from '@/components/Header';
import { PrimaryButton } from '@/components/PrimaryButton';
import { TrendChart } from '@/components/TrendChart';
import { useUsage } from '@/hooks/useUsage';
import { formatCompactDuration } from '@/utils/format';
import type { ClearUsageMessage, ClearUsageReply } from '@/utils/tracking/messages';
import { rangeOptions, type RangeKey } from '@/utils/stats/periods';
import { analyticsSpan, buildAnalyticsData } from '@/utils/stats/views';
import styles from './AnalyticsPage.module.css';

/** Donut colors in rank order: primary, secondary, teal, accent. */

function openDashboard() {
  void browser.tabs.create({ url: browser.runtime.getURL('/dashboard.html') });
}

/** Asks the background to delete all browsing history. Resolves to whether it worked. */
async function clearUsageData(): Promise<boolean> {
  try {
    const reply = (await browser.runtime.sendMessage({ type: 'data:clear' } satisfies ClearUsageMessage)) as
      | ClearUsageReply
      | undefined;
    return reply?.ok === true;
  } catch (error) {
    console.error('[WebStats] could not clear usage:', error);
    return false;
  }
}

export function AnalyticsPage() {
  const [range, setRange] = useState<RangeKey>('month');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  // useUsage re-reads by itself once the background reports the wipe.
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

  const clear = async () => {
    setConfirmClear(false);
    setClearing(true);
    setClearFailed(false);
    const ok = await clearUsageData();
    setClearing(false);
    setClearFailed(!ok);
  };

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
            <ul className={styles.trendLegend}>
              <li>
                <span className={styles.trendDot} style={{ background: palette.primary }} />
                Interaction time
              </li>
              <li>
                <span className={styles.trendDot} style={{ background: palette.secondary }} />
                Total time (incl. idle)
              </li>
            </ul>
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

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.clearButton}
          disabled={clearing}
          onClick={() => setConfirmClear(true)}
        >
          {clearing ? 'Clearing…' : 'Clear data'}
        </button>
        <PrimaryButton className={styles.viewButton} icon={externalLinkIcon} onClick={openDashboard}>
          View data
        </PrimaryButton>
      </div>
      {clearFailed && (
        <p className={styles.error} role="alert">
          Could not clear your data. Please try again.
        </p>
      )}

      {confirmClear && (
        <ConfirmDialog
          title="Clear all browsing data?"
          message="This permanently deletes the time and visits recorded for every website on this device. Your settings are kept, and time used today still counts toward your Attention Guard limits. This cannot be undone."
          cancelLabel="Keep data"
          confirmLabel="Clear data"
          onCancel={() => setConfirmClear(false)}
          onConfirm={() => void clear()}
        />
      )}
    </div>
  );
}
