import { ProgressBar } from './ProgressBar';
import styles from './BarList.module.css';

export interface BarListItem {
  name: string;
  value: number;
}

/** Horizontal bar ranking: label, bar scaled to the top value, and the count. */
export function BarList({ items }: { items: BarListItem[] }) {
  const max = Math.max(1, ...items.map((i) => i.value));
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item.name} className={styles.row} title={`${item.name}: ${item.value} visits`}>
          <span className={styles.label}>{item.name}</span>
          <ProgressBar value={item.value / max} height={6} />
          <span className={styles.count}>{item.value.toLocaleString()}</span>
        </li>
      ))}
    </ul>
  );
}
