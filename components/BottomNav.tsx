import { Icon } from './Icon';
import homeIcon from '@/assets/icons/nav-home.svg';
import analyticsIcon from '@/assets/icons/nav-analytics.svg';
import guardIcon from '@/assets/icons/nav-guard.svg';
import settingsIcon from '@/assets/icons/nav-settings.svg';
import styles from './BottomNav.module.css';

export type NavTab = 'home' | 'analytics' | 'guard' | 'settings';

const items: { id: NavTab; label: string; icon: string }[] = [
  { id: 'home', label: 'Home', icon: homeIcon },
  { id: 'analytics', label: 'Analytics', icon: analyticsIcon },
  { id: 'guard', label: 'Guard', icon: guardIcon },
  { id: 'settings', label: 'Settings', icon: settingsIcon },
];

interface BottomNavProps {
  active: NavTab;
  onChange: (tab: NavTab) => void;
}

/** Bottom tab bar shared by every popup screen. */
export function BottomNav({ active, onChange }: BottomNavProps) {
  return (
    <nav className={styles.nav} aria-label="Main">
      {items.map((item) => {
        const isActive = item.id === active;
        return (
          <button
            key={item.id}
            type="button"
            className={isActive ? `${styles.item} ${styles.active}` : styles.item}
            aria-current={isActive ? 'page' : undefined}
            onClick={() => onChange(item.id)}
          >
            <span className={styles.pill}>
              <Icon src={item.icon} size={18} />
            </span>
            <span className={styles.label}>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
