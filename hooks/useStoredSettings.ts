import { useCallback, useEffect, useRef, useState } from 'react';
import type { WxtStorageItem } from 'wxt/utils/storage';

/**
 * A settings object kept in `browser.storage.local`. Returns null until the
 * stored value is read, then the value and an updater that saves every
 * change. Changes made elsewhere (another page, the background) show up too.
 */
export function useStoredSettings<T>(
  item: WxtStorageItem<T, Record<string, unknown>>,
  normalize: (value: unknown) => T,
): [T | null, (update: (prev: T) => T) => void] {
  const [value, setValue] = useState<T | null>(null);
  const current = useRef<T | null>(null);

  useEffect(() => {
    let cancelled = false;
    const apply = (raw: unknown) => {
      if (cancelled) return;
      const next = normalize(raw);
      current.current = next;
      setValue(next);
    };
    void item.getValue().then(apply, (error: unknown) => {
      console.error('[WebStats] could not read settings:', error);
      apply(undefined);
    });
    const unwatch = item.watch(apply);
    return () => {
      cancelled = true;
      unwatch();
    };
    // The item and normalizer are module constants.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const update = useCallback(
    (fn: (prev: T) => T) => {
      if (current.current === null) return;
      const next = fn(current.current);
      current.current = next;
      setValue(next);
      void item.setValue(next).catch((error: unknown) => console.error('[WebStats] could not save settings:', error));
    },
    [item],
  );

  return [value, update];
}
