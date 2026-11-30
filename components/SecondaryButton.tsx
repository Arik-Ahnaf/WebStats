import type { ButtonHTMLAttributes } from 'react';
import styles from './SecondaryButton.module.css';

/** Grey button for secondary actions such as "Save limit" and "Turn off". */
export function SecondaryButton({ className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={[styles.button, className].filter(Boolean).join(' ')} {...rest} />;
}
