import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './PrimaryButton.module.css';

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Optional icon URL shown after the label. */
  icon?: string;
  /** "large" is the 42px full-width button; "small" is the 30px form button. */
  size?: 'large' | 'small';
  children: ReactNode;
}

/** Accent button. */
export function PrimaryButton({ icon, size = 'large', children, className, ...rest }: PrimaryButtonProps) {
  return (
    <button
      type="button"
      className={[styles.button, styles[size], className].filter(Boolean).join(' ')}
      {...rest}
    >
      <span>{children}</span>
      {icon && <img src={icon} width={11.5} height={11.5} alt="" />}
    </button>
  );
}
