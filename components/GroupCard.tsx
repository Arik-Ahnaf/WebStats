import { LimitChip } from './LimitChip';
import { SecondaryButton } from './SecondaryButton';
import { TextButton } from './TextButton';
import { formatLimit } from '@/utils/limits';
import styles from './GroupCard.module.css';

interface GroupCardProps {
  name: string;
  minutes: number;
  websiteCount: number;
  enabled: boolean;
  onToggle: () => void;
  onRemove: () => void;
}

/** A shared-limit group: name, member count, limit, and Remove / Turn off actions. */
export function GroupCard({ name, minutes, websiteCount, enabled, onToggle, onRemove }: GroupCardProps) {
  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <div className={styles.titles}>
          <span className={styles.name}>{name}</span>
          <span className={styles.count}>
            {websiteCount === 1 ? '1 website' : `${websiteCount} websites`}
            {!enabled && ' · Off'}
          </span>
        </div>
        <LimitChip label={formatLimit(minutes)} muted={!enabled} />
      </div>
      <div className={styles.actions}>
        <TextButton tone="danger" onClick={onRemove}>
          Remove
        </TextButton>
        <SecondaryButton className={styles.toggle} onClick={onToggle}>
          {enabled ? 'Turn off' : 'Turn on'}
        </SecondaryButton>
      </div>
    </article>
  );
}
