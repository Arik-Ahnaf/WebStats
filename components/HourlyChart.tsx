import { formatDuration } from '@/utils/format';
import styles from './HourlyChart.module.css';

interface HourlyChartProps {
  /** 24 values, minutes per hour starting at 12 AM. */
  minutesByHour: number[];
}

const MAX_BAR = 39;
const MIN_BAR = 3;

function hourLabel(hour: number): string {
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h} ${suffix}`;
}

/** 24 small bars showing browsing time per hour of the day. */
export function HourlyChart({ minutesByHour }: HourlyChartProps) {
  const max = Math.max(1, ...minutesByHour);
  return (
    <div className={styles.chart}>
      <div className={styles.bars} role="img" aria-label="Browsing time by hour">
        {minutesByHour.map((minutes, hour) => (
          <div
            key={hour}
            className={styles.bar}
            style={{ height: Math.max(MIN_BAR, Math.round((minutes / max) * MAX_BAR)) }}
            title={`${hourLabel(hour)} · ${formatDuration(minutes)}`}
          />
        ))}
      </div>
      <div className={styles.labels}>
        <span>12 AM</span>
        <span>12 PM</span>
        <span>12 AM</span>
      </div>
    </div>
  );
}
