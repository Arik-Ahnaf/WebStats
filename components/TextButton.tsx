import type { ButtonHTMLAttributes } from 'react';
import styles from './TextButton.module.css';

interface TextButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  tone?: 'danger' | 'primary';
}

/** Borderless text action, such as "Remove". */
export function TextButton({ tone = 'primary', className, ...rest }: TextButtonProps) {
  return <button type="button" className={[styles.button, styles[tone], className].filter(Boolean).join(' ')} {...rest} />;
}
