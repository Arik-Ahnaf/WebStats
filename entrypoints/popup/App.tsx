import { useEffect, useRef, useState } from 'react';
import { BottomNav, type NavTab } from '@/components/BottomNav';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { HomePage } from './pages/HomePage';
import { PlaceholderPage } from './pages/PlaceholderPage';
import styles from './App.module.css';

export function App() {
  const [tab, setTab] = useState<NavTab>('home');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  return (
    <div className={styles.app}>
      <main ref={scrollRef} className={styles.content}>
        {tab === 'home' && <HomePage onViewAll={() => setTab('analytics')} onOpenGuard={() => setTab('guard')} />}
        {tab === 'analytics' && <AnalyticsPage />}
        {tab === 'guard' && (
          <PlaceholderPage title="Attention Guard" message="Daily limits and blocking will live here." />
        )}
        {tab === 'settings' && <PlaceholderPage title="Settings" message="Tracking and data options will live here." />}
      </main>
      <BottomNav active={tab} onChange={setTab} />
    </div>
  );
}
