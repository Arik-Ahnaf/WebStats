import { formatDuration } from '@/utils/format';
import styles from './GuardStatus.module.css';

interface GuardStatusProps {
  active: boolean;
  /** Smallest time left today across the limits, or null when no limit is set. */
  minutesRemaining: number | null;
  onClick?: () => void;
}

/** Attention Guard summary strip: remaining time and whether the guard is on. */
export function GuardStatus({ active, minutesRemaining, onClick }: GuardStatusProps) {
  return (
    <button type="button" className={styles.strip} onClick={onClick}>
      <span className={styles.text}>
        <span className={styles.title}>Attention Guard</span>
        <span className={styles.remaining}>
          {!active
            ? 'No limits today'
            : minutesRemaining === null
              ? 'No limits set'
              : `${formatDuration(minutesRemaining)} remaining`}
        </span>
      </span>
      <span className={active ? styles.active : styles.inactive}>{active ? 'Active' : 'Off'}</span>
    </button>
  );
}
