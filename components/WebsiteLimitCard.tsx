import { useEffect, useId, useState } from 'react';
import { FieldLabel } from './FieldLabel';
import { LimitChip } from './LimitChip';
import { SecondaryButton } from './SecondaryButton';
import { Select } from './Select';
import { SiteAvatar } from './SiteAvatar';
import { TextButton } from './TextButton';
import { formatLimit, minuteOptions, type EffectiveLimit } from '@/utils/limits';
import styles from './WebsiteLimitCard.module.css';

interface WebsiteLimitCardProps {
  domain: string;
  /** The site's own daily limit in minutes, or null to use its group's limit. */
  minutes: number | null;
  /** Name of the group the site belongs to, if any. */
  groupName?: string;
  /** The limit that actually applies, after the individual-over-group rule. */
  limit: EffectiveLimit;
  onSave: (minutes: number | null) => void;
  onRemove: () => void;
}

const toDraft = (minutes: number | null) => (minutes === null ? '' : String(minutes));

/** One website with its limit, an editable minutes field, and Remove / Save actions. */
export function WebsiteLimitCard({ domain, minutes, groupName, limit, onSave, onRemove }: WebsiteLimitCardProps) {
  const fieldId = useId();
  const [draft, setDraft] = useState(toDraft(minutes));
  useEffect(() => setDraft(toDraft(minutes)), [minutes]);

  const sourceLabel = limit.source === 'group' ? 'Group limit' : limit.source === 'individual' ? 'Individual limit' : 'No limit';
  const description = groupName ? `Group: ${groupName} · ${sourceLabel}` : sourceLabel;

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
        <LimitChip label={limit.minutes === null ? 'Off' : formatLimit(limit.minutes)} muted={limit.minutes === null} />
      </div>

      <FieldLabel htmlFor={fieldId} className={styles.label}>
        {groupName ? 'Individual minutes (overrides group limit)' : 'Individual minutes'}
      </FieldLabel>
      <Select
        id={fieldId}
        value={draft}
        options={minuteOptions(minutes ?? undefined)}
        placeholder={groupName ? 'Group limit' : undefined}
        onChange={setDraft}
      />

      <div className={styles.actions}>
        <TextButton tone="danger" onClick={onRemove}>
          Remove
        </TextButton>
        <SecondaryButton onClick={() => onSave(draft === '' ? null : Number(draft))}>Save limit</SecondaryButton>
      </div>
    </article>
  );
}
