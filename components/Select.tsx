import chevronUrl from '@/assets/icons/chevron-down.svg';
import styles from './Field.module.css';

interface SelectProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  /** Label of the empty option, shown in the muted placeholder colour. */
  placeholder?: string;
  id?: string;
  className?: string;
  disabled?: boolean;
  'aria-label'?: string;
}

/** Form select styled like the design's Input, with a chevron. */
export function Select<T extends string>({
  value,
  options,
  onChange,
  placeholder,
  id,
  className,
  disabled,
  'aria-label': ariaLabel,
}: SelectProps<T>) {
  const isPlaceholder = placeholder !== undefined && value === '';
  return (
    <select
      id={id}
      className={[styles.field, styles.withChevron, isPlaceholder && styles.placeholder, className]
        .filter(Boolean)
        .join(' ')}
      style={{ backgroundImage: `url("${chevronUrl}")` }}
      value={value}
      disabled={disabled}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value as T)}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
