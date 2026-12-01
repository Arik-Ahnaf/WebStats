import chevronUrl from '@/assets/icons/chevron-down.svg';
import styles from './Dropdown.module.css';

interface DropdownProps<T extends string> {
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  'aria-label'?: string;
  className?: string;
}

/** Compact select box with the design's border and chevron. */
export function Dropdown<T extends string>({
  value,
  options,
  onChange,
  'aria-label': ariaLabel,
  className,
}: DropdownProps<T>) {
  return (
    <select
      className={className ? `${styles.select} ${className}` : styles.select}
      style={{ backgroundImage: `url("${chevronUrl}")` }}
      value={value}
      aria-label={ariaLabel}
      onChange={(e) => onChange(e.target.value as T)}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </select>
  );
}
