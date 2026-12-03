import styles from './GuardModePicker.module.css';

export type GuardMode = 'light' | 'aggressive';

const modes: { value: GuardMode; label: string; help: string }[] = [
  { value: 'light', label: 'Light', help: 'Full-screen reminder you can dismiss once a day.' },
  { value: 'aggressive', label: 'Aggressive', help: 'Sites stay blocked until the daily reset. No dismissal.' },
];

interface GuardModePickerProps {
  value: GuardMode;
  onChange: (mode: GuardMode) => void;
  disabled?: boolean;
  /** Shown instead of the mode's help line, such as a pending change. */
  note?: string;
}

/** Two-option switch between Light and Aggressive guard, with a line explaining the choice. */
export function GuardModePicker({ value, onChange, disabled, note }: GuardModePickerProps) {
  const help = modes.find((m) => m.value === value)?.help ?? '';
  return (
    <div className={styles.wrap}>
      <div className={styles.options} role="radiogroup" aria-label="Guard mode">
        {modes.map((mode) => {
          const selected = mode.value === value;
          return (
            <button
              key={mode.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              className={[styles.option, selected && styles[mode.value]].filter(Boolean).join(' ')}
              onClick={() => onChange(mode.value)}
            >
              {mode.label}
            </button>
          );
        })}
      </div>
      <p className={styles.help}>{note ?? help}</p>
    </div>
  );
}
