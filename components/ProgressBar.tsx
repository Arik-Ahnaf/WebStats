import styles from './ProgressBar.module.css';

interface ProgressBarProps {
  /** Fill fraction from 0 to 1. */
  value: number;
  /** Bar thickness in px. The ends are fully rounded. */
  height?: number;
  color?: string;
}

/** Thin rounded track with a proportional fill. */
export function ProgressBar({ value, height = 4, color }: ProgressBarProps) {
  const pct = Math.min(1, Math.max(0, value)) * 100;
  return (
    <div className={styles.track} style={{ height, borderRadius: height / 2 }}>
      <div
        className={styles.fill}
        style={{ width: `${pct}%`, borderRadius: height / 2, background: color }}
      />
    </div>
  );
}
