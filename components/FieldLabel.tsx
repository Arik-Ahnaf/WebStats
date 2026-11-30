import type { ReactNode } from 'react';
import styles from './FieldLabel.module.css';

interface FieldLabelProps {
  htmlFor?: string;
  /** 10px for compact forms, 11px for primary fields. */
  size?: 10 | 11;
  className?: string;
  children: ReactNode;
}

/** Small muted label above a form field. */
export function FieldLabel({ htmlFor, size = 10, className, children }: FieldLabelProps) {
  return (
    <label htmlFor={htmlFor} className={[styles.label, className].filter(Boolean).join(' ')} style={{ fontSize: size }}>
      {children}
    </label>
  );
}
