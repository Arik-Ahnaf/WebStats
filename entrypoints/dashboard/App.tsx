import { useEffect, useState } from 'react';
import externalLinkIcon from '@/assets/icons/external-link.svg';
import { ComingSoon } from '@/components/ComingSoon';
import { Dropdown } from '@/components/Dropdown';
import { PrimaryButton } from '@/components/PrimaryButton';
import { dashboardData, rangeOptions, sidebarGuard, summarize, type RangeKey } from '@/utils/dashboard-data';
import { GraphView } from './GraphView';
import { Sidebar, type ViewKey } from './Sidebar';
import styles from './App.module.css';

const views: ViewKey[] = ['dashboard', 'graph', 'about'];

/** Reads the view from the URL hash so a reload stays on the same section. */
function viewFromHash(): ViewKey {
  const hash = window.location.hash.slice(1) as ViewKey;
  return views.includes(hash) ? hash : 'graph';
}

/** Full-page view: navigation panel on the left, analytics on the right. */
export function App() {
  const [view, setView] = useState<ViewKey>(viewFromHash);
  const [range, setRange] = useState<RangeKey>('month');
  const data = dashboardData[range];
  const summary = summarize(data);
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
        totalMinutes={summary.totalMinutes}
        guardActive={sidebarGuard.active}
      />

      <main className={styles.viewer}>
        {view === 'graph' ? (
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
            <GraphView data={data} />
          </>
        ) : (
          <div className={styles.placeholder}>
            {view === 'dashboard' ? (
              <ComingSoon title="Dashboard" message="This section is not designed yet. Open Graph for your analytics." />
            ) : (
              <ComingSoon
                title="About WebStats"
                message="Privacy-focused time tracking. All of your data stays on this device."
              />
            )}
          </div>
        )}
      </main>
    </div>
  );
}
