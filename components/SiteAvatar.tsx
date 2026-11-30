import styles from './SiteAvatar.module.css';

/** Square tile with the first letter of a site's domain. */
export function SiteAvatar({ domain }: { domain: string }) {
  return (
    <span className={styles.avatar} aria-hidden="true">
      {domain.charAt(0).toUpperCase()}
    </span>
  );
}
