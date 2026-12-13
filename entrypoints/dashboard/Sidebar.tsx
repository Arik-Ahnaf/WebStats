import { Icon } from '@/components/Icon';
import { useStoredSettings } from '@/hooks/useStoredSettings';
import { useResolvedTheme } from '@/hooks/useTheme';
import { normalizeAppearanceSettings } from '@/utils/settings/appearance';
import { appearanceSettingsItem } from '@/utils/settings/items';
import dashboardIcon from '@/assets/icons/sidebar-dashboard.svg';
import githubIcon from '@/assets/icons/github.svg';
import aboutIcon from '@/assets/icons/sidebar-about.svg';
import graphIcon from '@/assets/icons/sidebar-graph.svg';
import lightbulbIcon from '@/assets/icons/lightbulb.svg';
import logoUrl from '@/assets/icons/logo.svg';
import { formatCompactDuration } from '@/utils/format';
import styles from './Sidebar.module.css';

const repositoryUrl = 'https://github.com/Arik-Ahnaf/WebStats';

export type ViewKey = 'dashboard' | 'graph' | 'about';

interface SidebarProps {
  view: ViewKey;
  onViewChange: (view: ViewKey) => void;
  /** Caption above the big number, such as "This month". */
  periodLabel: string;
  /** Total time in the period, including idle time. */
  totalMinutes: number;
  /** Interaction (active) time in the period. */
  interactionMinutes: number;
  guardActive: boolean;
}

const navItems: { key: ViewKey; label: string; icon: string }[] = [
  { key: 'dashboard', label: 'Dashboard', icon: dashboardIcon },
  { key: 'graph', label: 'Graph', icon: graphIcon },
  { key: 'about', label: 'About', icon: aboutIcon },
];

/** Left navigation panel of the full-page view. */
export function Sidebar({
  view,
  onViewChange,
  periodLabel,
  totalMinutes,
  interactionMinutes,
  guardActive,
}: SidebarProps) {
  const [, setAppearance] = useStoredSettings(appearanceSettingsItem, normalizeAppearanceSettings);
  const nextTheme = useResolvedTheme() === 'dark' ? 'light' : 'dark';
  const themeLabel = `Switch to ${nextTheme} theme`;
  return (
    <aside className={styles.panel}>
      <div className={styles.brand}>
        <div className={styles.wordmarkRow}>
          <img src={logoUrl} width={43} height={44} alt="" />
          <span className={styles.wordmark}>WebStats</span>
        </div>
        <p className={styles.tagline}>Your time, in perspective</p>
      </div>

      <nav className={styles.nav} aria-label="Sections">
        {navItems.map((item) => {
          const active = item.key === view;
          return (
            <button
              key={item.key}
              type="button"
              className={`${styles.navItem} ${active ? styles.navActive : ''}`}
              aria-current={active ? 'page' : undefined}
              onClick={() => onViewChange(item.key)}
            >
              {active && <span className={styles.indicator} aria-hidden="true" />}
              <span className={styles.navIcon} aria-hidden="true">
                <Icon src={item.icon} size={24} color={active ? 'var(--primary-color)' : 'var(--muted-color)'} />
              </span>
              <span className={styles.navLabel}>{item.label}</span>
              {active && (
                <span className={styles.chevron} aria-hidden="true">
                  ›
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <hr className={styles.divider} />

      <div className={styles.period}>
        <p className={styles.periodLabel}>{periodLabel}</p>
        <div className={styles.periodStats}>
          <div className={styles.periodStat}>
            <p className={styles.periodValue}>{formatCompactDuration(totalMinutes)}</p>
            <p className={styles.periodCaption}>Total time, incl. idle</p>
          </div>
          <span className={styles.periodDivider} aria-hidden="true" />
          <div className={styles.periodStat}>
            <p className={`${styles.periodValue} ${styles.periodInteraction}`}>
              {formatCompactDuration(interactionMinutes)}
            </p>
            <p className={styles.periodCaption}>Interaction time</p>
          </div>
        </div>
      </div>

      <div className={styles.guard}>
        <div>
          <p className={styles.guardTitle}>Attention Guard</p>
          <p className={styles.guardText}>Helping you browse with intention</p>
        </div>
        <span className={`${styles.guardStatus} ${guardActive ? '' : styles.guardOff}`}>
          {guardActive ? 'Active' : 'Off'}
        </span>
      </div>

      <div className={styles.footer}>
        <a className={styles.github} href={repositoryUrl} target="_blank" rel="noreferrer">
          <Icon src={githubIcon} size={24} />
          <span className={styles.githubLabel}>GitHub</span>
          <span className={styles.external} aria-hidden="true">
            ↗
          </span>
        </a>
        <button
          type="button"
          className={styles.theme}
          aria-label={themeLabel}
          title={themeLabel}
          onClick={() => setAppearance((s) => ({ ...s, theme: nextTheme }))}
        >
          <Icon src={lightbulbIcon} size={24} />
        </button>
      </div>
    </aside>
  );
}
