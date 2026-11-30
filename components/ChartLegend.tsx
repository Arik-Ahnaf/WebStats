import styles from './ChartLegend.module.css';

export interface LegendItem {
  name: string;
  value: string;
  color: string;
}

/** Vertical legend: colored dot, name and a right-aligned value per row. */
export function ChartLegend({ items }: { items: LegendItem[] }) {
  return (
    <ul className={styles.legend}>
      {items.map((item) => (
        <li key={item.name} className={styles.row}>
          <span className={styles.dot} style={{ background: item.color }} />
          <span className={styles.name}>{item.name}</span>
          <span className={styles.value}>{item.value}</span>
        </li>
      ))}
    </ul>
  );
}
