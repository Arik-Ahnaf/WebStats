import { useEffect, useMemo, useState } from 'react';
import externalLinkIcon from '@/assets/icons/external-link.svg';
import { Dropdown } from '@/components/Dropdown';
import { PrimaryButton } from '@/components/PrimaryButton';
import { useStoredSettings } from '@/hooks/useStoredSettings';
import { useUsage } from '@/hooks/useUsage';
import { normalizeGuardSettings } from '@/utils/settings/guard';
import { guardSettingsItem } from '@/utils/settings/items';
import { rangeOptions, type RangeKey } from '@/utils/stats/periods';
import { buildGraphData } from '@/utils/stats/graph';
import { buildDashboardData, dashboardSpan, summarize } from '@/utils/stats/views';
import { AboutView } from './AboutView';
import { DashboardView } from './DashboardView';
import { GraphView } from './GraphView';
import graphStyles from './GraphView.module.css';
import { Sidebar, type ViewKey } from './Sidebar';
import styles from './App.module.css';

const graphRanges: { value: RangeKey; label: string }[] = [
  { value: 'today', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

const views: ViewKey[] = ['dashboard', 'graph', 'about'];

/** Reads the view from the URL hash so a reload stays on the same section. */
function viewFromHash(): ViewKey {
  const hash = window.location.hash.slice(1) as ViewKey;
  return views.includes(hash) ? hash : 'dashboard';
}

/** Full-page view: navigation panel on the left, analytics on the right. */
export function App() {
  const [view, setView] = useState<ViewKey>(viewFromHash);
  const [range, setRange] = useState<RangeKey>('month');
  const usage = useUsage(range, (clock) => dashboardSpan(range, clock));
  const data = useMemo(() => (usage ? buildDashboardData(range, usage.records, usage.clock) : null), [range, usage]);
  const summary = data ? summarize(data) : null;
  const graph = useMemo(() => (usage ? buildGraphData(range, usage.records, usage.clock) : null), [range, usage]);
  const [guard] = useStoredSettings(guardSettingsItem, normalizeGuardSettings);
  const rangeLabel = rangeOptions.find((o) => o.value === range)?.label ?? '';

  useEffect(() => {
    const onHashChange = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  function changeView(next: ViewKey) {
    window.location.hash = next;
    setView(next);
  }

  return (
    <div className={styles.page}>
      <Sidebar
        view={view}
        onViewChange={changeView}
        periodLabel={rangeLabel}
        totalMinutes={summary?.totalWithIdleMinutes ?? 0}
        interactionMinutes={summary?.totalMinutes ?? 0}
        guardActive={guard?.enabled ?? false}
      />

      <main className={styles.viewer}>
        {view === 'dashboard' ? (
          <>
            <header className={styles.header}>
              <div>
                <h1 className={styles.title}>Your browsing, at a glance.</h1>
                <p className={styles.subtitle}>Understand your habits. Make room for what matters.</p>
              </div>
              <div className={styles.actions}>
                <Dropdown
                  className={styles.range}
                  value={range}
                  options={rangeOptions}
                  onChange={setRange}
                  aria-label="Date range"
                />
                {/* Data export is not built yet; the button is here to match the design. */}
                <PrimaryButton className={styles.viewData} icon={externalLinkIcon} title="Coming soon">
                  View data
                </PrimaryButton>
              </div>
            </header>
            {data && <DashboardView data={data} />}
          </>
        ) : view === 'graph' ? (
          <>
            <header className={styles.header}>
              <div>
                <h1 className={styles.title}>Explore your browsing</h1>
                <p className={styles.subtitle}>Dig into when, where and how your time online is spent.</p>
              </div>
              <div className={graphStyles.rangeSwitch} role="group" aria-label="Date range">
                {graphRanges.map((r) => (
                  <button key={r.label} type="button" aria-pressed={r.value === range} onClick={() => setRange(r.value)}>
                    {r.label}
                  </button>
                ))}
                {/* Custom date ranges are not built yet; the option is here to match the design. */}
                <span className={graphStyles.tooltipWrap} data-tooltip="Custom ranges will be implemented soon">
                  <button type="button" aria-pressed={false} disabled aria-label="Custom (will be implemented soon)">
                    Custom
                  </button>
                </span>
              </div>
            </header>
            {graph && <GraphView data={graph} />}
          </>
        ) : (
          <AboutView />
        )}
      </main>
    </div>
  );
}
