import styles from './ComingSoon.module.css';

/** Placeholder for screens that are designed but not built yet. */
export function ComingSoon({ title, message }: { title: string; message: string }) {
  return (
    <div className={styles.wrap}>
      <h1 className={styles.title}>{title}</h1>
      <p className={styles.message}>{message}</p>
    </div>
  );
}
