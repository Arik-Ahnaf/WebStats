import { useEffect, useId, useState } from 'react';
import { FieldLabel } from './FieldLabel';
import { LimitChip } from './LimitChip';
import { SecondaryButton } from './SecondaryButton';
import { Select } from './Select';
import { SiteAvatar } from './SiteAvatar';
import { TextButton } from './TextButton';
import { formatLimit, minuteOptions } from '@/utils/limits';
import styles from './WebsiteLimitCard.module.css';

interface WebsiteLimitCardProps {
  domain: string;
  /** The site's own daily limit in minutes. */
  minutes: number;
  /** Name of the group the site belongs to, if any. */
  groupName?: string;
  /** Group limit in minutes, when a group limit applies to this site. */
  groupMinutes?: number;
  onSave: (minutes: number) => void;
  onRemove: () => void;
}

/** One website with its limit, an editable minutes field, and Remove / Save actions. */
export function WebsiteLimitCard({
  domain,
  minutes,
  groupName,
  groupMinutes,
  onSave,
  onRemove,
}: WebsiteLimitCardProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState(String(minutes));
  useEffect(() => setDraft(String(minutes)), [minutes]);

  const groupApplies = groupName !== undefined && groupMinutes !== undefined;
  const description = groupName ? `Group: ${groupName} · Group limit` : 'Individual limit';
  const chipMinutes = groupApplies ? groupMinutes : minutes;

  return (
    <article className={styles.card}>
      <div className={styles.head}>
        <SiteAvatar domain={domain} />
        <div className={styles.titles}>
          <span className={styles.domain} title={domain}>
            {domain}
          </span>
          <span className={styles.description}>{description}</span>
        </div>
        <LimitChip label={formatLimit(chipMinutes)} />
      </div>

      <FieldLabel htmlFor={fieldId} className={styles.label}>
        {groupName ? 'Individual minutes (group limit applies)' : 'Individual minutes'}
      </FieldLabel>
      <Select id={fieldId} value={draft} options={minuteOptions(minutes)} onChange={setDraft} />

      <div className={styles.actions}>
        <TextButton tone="danger" onClick={onRemove}>
          Remove
        </TextButton>
        <SecondaryButton onClick={() => onSave(Number(draft))}>
          Save limit
        </SecondaryButton>
      </div>
    </article>
  );
}
