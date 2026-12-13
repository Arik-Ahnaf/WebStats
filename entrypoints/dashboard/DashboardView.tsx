import { usePalette } from '@/hooks/useTheme';
import { ActivityChart } from '@/components/ActivityChart';
import { DonutChart } from '@/components/DonutChart';
import { ProgressBar } from '@/components/ProgressBar';
import { useElementSize } from '@/hooks/useElementSize';
import { formatCompactDuration, formatPercentDelta } from '@/utils/format';
import { summarize, type DashboardData } from '@/utils/stats/views';
import styles from './DashboardView.module.css';


interface DashboardViewProps {
  data: DashboardData;
}

const unitPlural = { day: 'days', hour: 'hours', month: 'months' } as const;
const averageTitle = { day: 'Daily average', hour: 'Hourly average', month: 'Monthly average' } as const;

/** Summary cards, activity chart, time by website and most visited websites. */
export function DashboardView({ data }: DashboardViewProps) {
  const summary = summarize(data);
  const palette = usePalette();
  /** Chart colors from the full-page design: primary, secondary, accent, muted. */
  const dashboardColors = {
    current: palette.primary,
    previous: palette.secondary,
    slices: [palette.primary, palette.secondary, palette.accent, palette.muted],
  };
  const [chartRef, chartSize] = useElementSize<HTMLDivElement>();
  const slices = data.topSites.map((s, i) => ({
    ...s,
    color: dashboardColors.slices[i % dashboardColors.slices.length] ?? dashboardColors.current,
  }));
  const maxVisits = Math.max(1, ...data.mostVisited.map((s) => s.visits));
  const rangeTitle = data.rangeLabel.charAt(0).toUpperCase() + data.rangeLabel.slice(1);

  return (
    <div className={styles.view}>
      <section className={styles.metrics} aria-label="Summary">
        <Metric
          label="Total time"
          value={formatCompactDuration(summary.totalWithIdleMinutes)}
          note="Includes idle time"
        />
        <Metric
          label="Interaction time"
          value={formatCompactDuration(summary.totalMinutes)}
          note={
            summary.changePercent == null
              ? `No data for ${data.previousLabel}`
              : `${formatPercentDelta(summary.changePercent)} vs. ${data.previousLabel}`
          }
          accent={summary.changePercent != null}
        />
        <Metric
          label={averageTitle[data.pointUnit]}
          value={formatCompactDuration(summary.averageMinutes)}
          note={`Interaction · ${summary.activePoints} ${unitPlural[data.pointUnit]}`}
        />
        <Metric
          label="Website visits"
          value={summary.totalVisits.toLocaleString()}
          note={`Across your top ${data.mostVisited.length} websites`}
        />
        <Metric
          label="Most visited"
          value={summary.topVisited?.name ?? '—'}
          note={
            summary.topVisited
              ? `${summary.topVisited.visits.toLocaleString()} visits ${data.rangeLabel}`
              : 'No visits yet'
          }
        />
      </section>

      <section className={`${styles.card} ${styles.activity}`}>
        <div className={styles.activityHead}>
          <div>
            <h2 className={styles.activityTitle}>Browsing activity</h2>
            <p className={styles.activitySubtitle}>{data.activitySubtitle}</p>
          </div>
          <ul className={styles.legend}>
            <li>
              <span className={styles.dot} style={{ background: dashboardColors.current }} />
              <span className={styles.legendCurrent}>{rangeTitle}</span>
            </li>
            <li>
              <span className={styles.dot} style={{ background: dashboardColors.previous }} />
              <span>{data.previousLabel.charAt(0).toUpperCase() + data.previousLabel.slice(1)}</span>
            </li>
          </ul>
        </div>
        <div ref={chartRef} className={styles.chart}>
          {chartSize.width > 0 && chartSize.height > 0 && (
            <ActivityChart
              points={data.activity}
              previous={data.previousActivity}
              previousLabel={data.previousLabel.charAt(0).toUpperCase() + data.previousLabel.slice(1)}
              highlightIndex={data.highlightIndex}
              width={chartSize.width}
              height={chartSize.height}
            />
          )}
        </div>
      </section>

      <div className={styles.bottom}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Time spent by website</h2>
          <p className={styles.cardSubtitle}>
            Top {slices.length} websites · {rangeTitle}
          </p>
          <div className={styles.donutRow}>
            <DonutChart
              slices={slices}
              caption={`Top ${slices.length} total`}
              size={112}
              innerRatio={0.79}
              variant="large"
            />
            <ul className={styles.timeList}>
              {slices.map((s) => (
                <li key={s.name}>
                  <span className={styles.dot} style={{ background: s.color }} />
                  <span className={styles.timeName}>{s.name}</span>
                  <span className={styles.timeValue}>{formatCompactDuration(s.minutes)}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className={styles.card}>
          <h2 className={styles.cardTitle}>Most visited websites</h2>
          <p className={styles.cardSubtitle}>Top {data.mostVisited.length} websites · Visit count</p>
          <ul className={styles.visitList}>
            {data.mostVisited.map((s) => (
              <li key={s.name} title={`${s.name}: ${s.visits.toLocaleString()} visits`}>
                <span className={styles.visitName}>{s.name}</span>
                <span className={styles.visitBar}>
                  <ProgressBar value={s.visits / maxVisits} height={6} />
                </span>
                <span className={styles.visitCount}>{s.visits.toLocaleString()}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Metric({ label, value, note, accent }: { label: string; value: string; note: string; accent?: boolean }) {
  return (
    <div className={styles.metric}>
      <p className={styles.metricLabel}>{label}</p>
      <p className={styles.metricValue}>{value}</p>
      <p className={`${styles.metricNote} ${accent ? styles.metricAccent : ''}`}>{note}</p>
    </div>
  );
}
