import { SiteAvatar } from './SiteAvatar';
import { TextButton } from './TextButton';
import styles from './ExcludedSiteRow.module.css';

interface ExcludedSiteRowProps {
  domain: string;
  onRemove: () => void;
}

/** One excluded website: initial tile, domain, "Not tracked" and a Remove action. */
export function ExcludedSiteRow({ domain, onRemove }: ExcludedSiteRowProps) {
  return (
    <li className={styles.row}>
      <SiteAvatar domain={domain} />
      <div className={styles.titles}>
        <span className={styles.domain} title={domain}>
          {domain}
        </span>
        <span className={styles.status}>Not tracked</span>
      </div>
      <TextButton tone="danger" onClick={onRemove} aria-label={`Remove ${domain} from excluded websites`}>
        Remove
      </TextButton>
    </li>
  );
}
