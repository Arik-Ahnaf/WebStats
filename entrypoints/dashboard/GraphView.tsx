import { useMemo, useState } from 'react';
import { SiteTrendsChart } from '@/components/SiteTrendsChart';
import { useElementSize } from '@/hooks/useElementSize';
import { usePalette } from '@/hooks/useTheme';
import { formatCompactDuration, formatPercentDelta } from '@/utils/format';
import { HEATMAP_DAY_NAMES, type GraphData, type SiteRow } from '@/utils/stats/graph';
import styles from './GraphView.module.css';

interface GraphViewProps {
  data: GraphData;
}

type SortKey = 'time' | 'total' | 'visits' | 'name';
const sortLabels: Record<SortKey, string> = {
  time: 'Interaction time',
  total: 'Total time',
  visits: 'Visits',
  name: 'Name',
};
const sortOrder: SortKey[] = ['time', 'total', 'visits', 'name'];
const TABLE_ROWS = 6;

/** Opacity steps of the heatmap legend, from the design. */
const SCALE = [0.1, 0.35, 0.6, 0.85, 1];

/** "9m 41s" for an average session. */
function formatSession(minutes: number | null): string {
  if (minutes == null) return '—';
  const total = Math.round(minutes * 60);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h}h ${m}m`;
  return m > 0 ? `${m}m ${s}s` : `${s}s`;
}

function sortSites(sites: SiteRow[], key: SortKey): SiteRow[] {
  const out = [...sites];
  if (key === 'total') out.sort((a, b) => b.totalMinutes - a.totalMinutes || b.minutes - a.minutes);
  else if (key === 'visits') out.sort((a, b) => b.visits - a.visits || b.minutes - a.minutes);
  else if (key === 'name') out.sort((a, b) => a.name.localeCompare(b.name));
  return out;
}

/** Heatmap of when the user browses, top-site trends and a table of every website. */
export function GraphView({ data }: GraphViewProps) {
  const palette = usePalette();
  const [sort, setSort] = useState<SortKey>('time');
  const [showAll, setShowAll] = useState(false);
  const [chartRef, chartSize] = useElementSize<HTMLDivElement>();
  const colors = [palette.primary, palette.secondary, palette.accent, palette.muted];
  const trendSeries = useMemo(
    () => data.trends.map((t, i) => ({ ...t, color: colors[i % colors.length] ?? palette.primary })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data.trends, palette],
  );
  const heatMax = Math.max(0, ...data.heatmap.flat());
  const sorted = sortSites(data.sites, sort);
  const rows = showAll ? sorted : sorted.slice(0, TABLE_ROWS);
  const previousTitle = data.previousLabel.toUpperCase();
  const unit = data.trendUnit === 'Hourly' ? 'hr' : data.trendUnit === 'Monthly' ? 'mo' : 'day';

  return (
    <div className={styles.view}>
      <div className={styles.top}>
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>When you browse</h2>
          <p className={styles.cardSubtitle}>Average activity by day and time · {data.periodName}</p>
          <div className={styles.heatmap} role="img" aria-label="Average browsing time by weekday and time of day">
            {data.heatmap.map((cells, row) => (
              <div key={row} className={styles.heatRow}>
                <span className={styles.dayLabel}>{HEATMAP_DAY_NAMES[row]}</span>
                {cells.map((m, slot) => {
                  const level = heatMax > 0 ? m / heatMax : 0;
                  return (
                    <span
                      key={slot}
                      className={styles.cell}
                      style={{ opacity: 0.08 + level * 0.92 }}
                      title={`${HEATMAP_DAY_NAMES[row]} ${slot * 2}:00–${slot * 2 + 2}:00 · ${formatCompactDuration(m)} on average`}
                    />
                  );
                })}
              </div>
            ))}
            <div className={styles.hourAxis}>
              <span />
              {['12 AM', '6 AM', '12 PM', '6 PM'].map((l) => (
                <span key={l}>{l}</span>
              ))}
            </div>
          </div>
          <div className={styles.heatFoot}>
            <span className={styles.insight}>{data.busiest ?? 'No browsing recorded yet'}</span>
            <span className={styles.scale}>
              Less
              {SCALE.map((o) => (
                <span key={o} className={styles.scaleCell} style={{ opacity: o }} />
              ))}
              More
            </span>
          </div>
        </section>

        <section className={`${styles.card} ${styles.trends}`}>
          <h2 className={styles.cardTitle}>Site trends</h2>
          <p className={styles.cardSubtitle}>
            {data.trendUnit} interaction minutes · Top {data.trends.length} websites · {data.periodName}
          </p>
          <div ref={chartRef} className={styles.trendChart}>
            {trendSeries.length > 0 && chartSize.width > 0 && chartSize.height > 0 && (
              <SiteTrendsChart
                labels={data.trendLabels}
                series={trendSeries}
                width={chartSize.width}
                height={chartSize.height}
              />
            )}
            {trendSeries.length === 0 && <p className={styles.empty}>No browsing recorded yet</p>}
          </div>
          <ul className={styles.legend}>
            {trendSeries.map((s) => (
              <li key={s.name}>
                <span className={styles.dot} style={{ background: s.color }} />
                {s.name} · {Math.round(s.average)}m/{unit}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className={`${styles.card} ${styles.tableCard}`}>
        <div className={styles.tableHead}>
          <div>
            <h2 className={styles.cardTitle}>All websites</h2>
            <p className={styles.cardSubtitle}>
              {showAll ? `All ${sorted.length}` : `Top ${rows.length}`} websites · Sorted by{' '}
              {sortLabels[sort].toLowerCase()} · {data.periodName}
            </p>
          </div>
          <button
            type="button"
            className={styles.link}
            onClick={() => setSort(sortOrder[(sortOrder.indexOf(sort) + 1) % sortOrder.length] ?? 'time')}
          >
            Sort: {sortLabels[sort]} ▾
          </button>
        </div>
        <div className={styles.tableScroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Website</th>
                <th className={styles.num}>Total time</th>
                <th className={styles.num}>Interaction</th>
                <th className={styles.num}>Visits</th>
                <th className={styles.num}>Avg. session</th>
                <th className={styles.num}>Vs. {previousTitle.toLowerCase()}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr key={s.name}>
                  <td>
                    <span className={styles.site}>
                      <span className={styles.badge} aria-hidden="true">
                        {s.name.charAt(0).toUpperCase()}
                      </span>
                      {s.name}
                    </span>
                  </td>
                  <td className={`${styles.num} ${styles.muted}`}>{formatCompactDuration(s.totalMinutes)}</td>
                  <td className={`${styles.num} ${styles.strong}`}>{formatCompactDuration(s.minutes)}</td>
                  <td className={styles.num}>{s.visits.toLocaleString()}</td>
                  <td className={styles.num}>{formatSession(s.avgSessionMinutes)}</td>
                  <td
                    className={`${styles.num} ${
                      s.changePercent == null ? styles.muted : s.changePercent > 0 ? styles.up : styles.down
                    }`}
                  >
                    {s.changePercent == null ? 'New' : formatPercentDelta(Math.round(s.changePercent))}
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan={6} className={styles.muted}>
                    No browsing recorded yet
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className={styles.tableFoot}>
          {sorted.length > TABLE_ROWS && (
            <button type="button" className={styles.link} onClick={() => setShowAll((v) => !v)}>
              {showAll ? '← Show top websites' : 'Show all websites →'}
            </button>
          )}
          <p className={styles.idleNote}>Total time includes idle time. Interaction time only counts active use.</p>
        </div>
      </section>
    </div>
  );
}
