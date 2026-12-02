import { useEffect, useRef, useState } from 'react';
import { BottomNav, type NavTab } from '@/components/BottomNav';
import { AnalyticsPage } from './pages/AnalyticsPage';
import { GuardPage } from './pages/GuardPage';
import { HomePage } from './pages/HomePage';
import { PermissionPromptPage } from './pages/PermissionPromptPage';
import { SettingsPage } from './pages/SettingsPage';
import { shouldShowPermissionPrompt } from '@/utils/permissions';
import styles from './App.module.css';

type Gate = 'checking' | 'permissions' | 'ready';

export function App() {
  const [gate, setGate] = useState<Gate>('checking');
  const [tab, setTab] = useState<NavTab>('home');
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    void shouldShowPermissionPrompt(browser.permissions, browser.storage.local).then((show) => {
      if (!cancelled) setGate(show ? 'permissions' : 'ready');
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // The prompt is taller than the 500px popup; index.html sizes the window by this attribute.
  useEffect(() => {
    document.documentElement.dataset.view = gate === 'permissions' ? 'permissions' : 'app';
  }, [gate]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 });
  }, [tab]);

  if (gate === 'checking') return null;
  if (gate === 'permissions') return <PermissionPromptPage onGranted={() => setGate('ready')} />;

  return (
    <div className={styles.app}>
      <main ref={scrollRef} className={styles.content}>
        {tab === 'home' && <HomePage onViewAll={() => setTab('analytics')} onOpenGuard={() => setTab('guard')} />}
        {tab === 'analytics' && <AnalyticsPage />}
        {tab === 'guard' && <GuardPage />}
        {tab === 'settings' && <SettingsPage />}
      </main>
      <BottomNav active={tab} onChange={setTab} />
    </div>
  );
}
