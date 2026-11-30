import type { InputHTMLAttributes } from 'react';
import chevronUrl from '@/assets/icons/chevron-down.svg';
import styles from './Field.module.css';

interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'onChange'> {
  value: string;
  onChange: (value: string) => void;
  invalid?: boolean;
  /** Suggestions shown as a dropdown list; adds the chevron. */
  suggestions?: string[];
}

/** Single-line text field. With suggestions it acts as a combo box. */
export function TextInput({ value, onChange, invalid, suggestions, className, id, ...rest }: TextInputProps) {
  const listId = suggestions && id ? `${id}-list` : undefined;
  return (
    <>
      <input
        id={id}
        className={[styles.field, suggestions && styles.withChevron, className].filter(Boolean).join(' ')}
        style={suggestions ? { backgroundImage: `url("${chevronUrl}")` } : undefined}
        value={value}
        aria-invalid={invalid || undefined}
        list={listId}
        onChange={(e) => onChange(e.target.value)}
        {...rest}
      />
      {listId && (
        <datalist id={listId}>
          {suggestions!.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      )}
    </>
  );
}
