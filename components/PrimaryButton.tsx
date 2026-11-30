import type { ButtonHTMLAttributes, ReactNode } from 'react';
import styles from './PrimaryButton.module.css';

interface PrimaryButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Optional icon URL shown after the label. */
  icon?: string;
  children: ReactNode;
}

/** Full-width accent button. */
export function PrimaryButton({ icon, children, className, ...rest }: PrimaryButtonProps) {
  return (
    <button type="button" className={[styles.button, className].filter(Boolean).join(' ')} {...rest}>
      <span>{children}</span>
      {icon && <img src={icon} width={11.5} height={11.5} alt="" />}
    </button>
  );
}
