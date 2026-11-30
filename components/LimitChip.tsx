import styles from './LimitChip.module.css';

/** Rounded pill showing a daily limit, such as "30m". */
export function LimitChip({ label, muted }: { label: string; muted?: boolean }) {
  return <span className={muted ? `${styles.chip} ${styles.muted}` : styles.chip}>{label}</span>;
}
