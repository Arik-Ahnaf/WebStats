import type { ReactNode } from 'react';
import styles from './SettingCard.module.css';

interface SettingCardProps {
  title: string;
  /** Description under the title, used when the card has no toggle row. */
  description?: string;
  /** Toggle (or other control) aligned to the right of the title. */
  control?: ReactNode;
  /** "top" lines the control up with the title; "center" centres it on a title-plus-description card. */
  controlAlign?: 'top' | 'center';
  className?: string;
  children?: ReactNode;
}

/** Settings block with a 16px title, an optional description and a control on the right. */
export function SettingCard({
  title,
  description,
  control,
  controlAlign = 'top',
  className,
  children,
}: SettingCardProps) {
  return (
    <section className={[styles.card, className].filter(Boolean).join(' ')}>
      <div className={styles.head}>
        <h2 className={styles.title}>{title}</h2>
        {control && (
          <div className={controlAlign === 'center' ? `${styles.control} ${styles.controlCenter}` : styles.control}>
            {control}
          </div>
        )}
      </div>
      {description && <p className={styles.description}>{description}</p>}
      {children}
    </section>
  );
}

interface SettingRowProps {
  label: string;
  description?: string;
  control: ReactNode;
}

/** A labelled setting inside a SettingCard, with its control on the right. */
export function SettingRow({ label, description, control }: SettingRowProps) {
  return (
    <div className={styles.row}>
      <div className={styles.rowLine}>
        <span className={styles.rowLabel}>{label}</span>
        <div className={styles.rowControl}>{control}</div>
      </div>
      {description && <p className={styles.rowDescription}>{description}</p>}
    </div>
  );
}
