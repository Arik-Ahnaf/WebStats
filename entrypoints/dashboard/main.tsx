import React from 'react';
import ReactDOM from 'react-dom/client';
import '@/styles/global.css';
import { ComingSoon } from '@/components/ComingSoon';
import { Header } from '@/components/Header';

/** Placeholder for the full-page dashboard, opened from "View data" in the popup. */
function Dashboard() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column' }}>
      <Header />
      <div style={{ flex: 1 }}>
        <ComingSoon title="Dashboard" message="The full-page analytics dashboard is coming soon." />
      </div>
    </div>
  );
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Dashboard />
  </React.StrictMode>,
);
