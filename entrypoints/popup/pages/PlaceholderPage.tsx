import { ComingSoon } from '@/components/ComingSoon';
import { Header } from '@/components/Header';
import styles from './PlaceholderPage.module.css';

export function PlaceholderPage({ title, message }: { title: string; message: string }) {
  return (
    <div className={styles.page}>
      <Header />
      <ComingSoon title={title} message={message} />
    </div>
  );
}
