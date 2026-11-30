import type { ReactNode } from 'react';
import logoUrl from '@/assets/icons/logo.svg';
import styles from './Header.module.css';

interface HeaderProps {
  /** Optional content on the right, such as the "Today" label. */
  right?: ReactNode;
}

/** App header shared by every screen: logo, wordmark and an optional right slot. */
export function Header({ right }: HeaderProps) {
  return (
    <header className={styles.header}>
      <img className={styles.logo} src={logoUrl} width={26} height={27} alt="" />
      <span className={styles.wordmark}>WebStats</span>
      {right != null && <div className={styles.right}>{right}</div>}
    </header>
  );
}
