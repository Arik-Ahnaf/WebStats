import { ProgressBar } from './ProgressBar';
import { formatDuration } from '@/utils/format';
import styles from './SiteUsageRow.module.css';

interface SiteUsageRowProps {
  name: string;
  minutes: number;
  /** Minutes of the top site, used to scale the bar. */
  maxMinutes: number;
}

/** Compact site row: name, time spent and a usage bar relative to the top site. */
export function SiteUsageRow({ name, minutes, maxMinutes }: SiteUsageRowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.line}>
        <span className={styles.name}>{name}</span>
        <span className={styles.time}>{formatDuration(minutes)}</span>
      </div>
      <ProgressBar value={maxMinutes > 0 ? minutes / maxMinutes : 0} height={4} />
    </div>
  );
}
