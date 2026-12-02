import { useState } from 'react';
import logoUrl from '@/assets/icons/logo.svg';
import { PrimaryButton } from '@/components/PrimaryButton';
import { requestRequiredPermissions } from '@/utils/permissions';
import styles from './PermissionPromptPage.module.css';

interface PermissionItem {
  initial: string;
  name: string;
  description: string;
}

/**
 * What each manifest permission is used for. Names follow the browsers' own
 * terms (Firefox "Access browser tabs", Chromium/Firefox site access) so they
 * match what the user sees in the browser's extension settings.
 */
const PERMISSIONS: PermissionItem[] = [
  { initial: 'T', name: 'Access browser tabs', description: 'See which website is open to time it.' },
  { initial: 'I', name: 'Detect when you’re idle', description: 'Pause tracking when you step away.' },
  { initial: 'S', name: 'Store data locally', description: 'Keep your stats on this device only.' },
  { initial: 'W', name: 'Access all websites', description: 'Show the Guard screen when a limit is hit.' },
];

interface PermissionPromptPageProps {
  /** Called once every required permission is granted. */
  onGranted: () => void;
}

/** First-run page that explains and requests WebStats' browser permissions. */
export function PermissionPromptPage({ onGranted }: PermissionPromptPageProps) {
  const [pending, setPending] = useState(false);
  const [denied, setDenied] = useState(false);

  const grant = () => {
    // No await before this call: the browser needs the click's user gesture.
    const result = requestRequiredPermissions(browser.permissions, browser.storage.local);
    setPending(true);
    setDenied(false);
    void result.then((granted) => {
      setPending(false);
      if (granted) onGranted();
      else setDenied(true);
    });
  };

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <img className={styles.logo} src={logoUrl} width={100} height={104} alt="" />
        <h1 className={styles.wordmark}>WebStats</h1>
        <p className={styles.intro}>
          WebStats needs these permissions to track your time. Grant them once to get started.
        </p>
      </section>

      <ul className={styles.list} aria-label="Permissions">
        {PERMISSIONS.map((p) => (
          <li key={p.name} className={styles.item}>
            <span className={styles.badge} aria-hidden="true">
              {p.initial}
            </span>
            <span className={styles.text}>
              <span className={styles.name}>{p.name}</span>
              <span className={styles.description}>{p.description}</span>
            </span>
          </li>
        ))}
      </ul>

      <PrimaryButton className={styles.button} onClick={grant} disabled={pending}>
        Grant permissions
      </PrimaryButton>
      <p className={denied ? `${styles.note} ${styles.error}` : styles.note} role={denied ? 'alert' : undefined}>
        {denied
          ? 'Site access was not granted. The Attention Guard can’t work without it.'
          : 'Manage these anytime in your browser’s extension settings.'}
      </p>
    </div>
  );
}
