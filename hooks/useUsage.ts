import { useEffect, useState } from 'react';
import { loadUsage } from '@/utils/stats/load';
import { DEFAULT_RESET_HOUR, type Period } from '@/utils/stats/periods';
import { usageClearedAtItem } from '@/utils/tracking/messages';
import { clockAt, type Clock, type StatRecord } from '@/utils/stats/views';

/** How often an open page re-reads today's usage, matching the tracker's heartbeat. */
export const LIVE_REFRESH_MS = 5_000;

export interface UsageSnapshot {
  records: StatRecord[];
  clock: Clock;
}

/**
 * Coarse fingerprint of a snapshot. Live time grows every few seconds; only
 * whole-minute changes are worth re-rendering the charts (which animate).
 */
function fingerprint({ records, clock }: UsageSnapshot): string {
  const rows = records.map((r) => `${r.statsDate}|${r.hour}|${r.domain}|${Math.floor(r.ms / 60_000)}|${r.visits}`);
  return `${clock.today}|${clock.hour}|${rows.sort().join(',')}`;
}

/**
 * Usage records for the span `spanFor` returns, kept live while the page is
 * open. `key` identifies the span (such as the selected range); while records
 * for a new key load, the hook returns null.
 */
export function useUsage(key: string, spanFor: (clock: Clock) => Period): UsageSnapshot | null {
  const [state, setState] = useState<{ key: string; print: string; snapshot: UsageSnapshot } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      const clock = clockAt(Date.now(), DEFAULT_RESET_HOUR);
      let records: StatRecord[];
      try {
        records = await loadUsage(spanFor(clock), clock.today, clock.resetHour);
      } catch (error) {
        console.error('[WebStats] could not read usage:', error);
        records = [];
      }
      if (cancelled) return;
      const snapshot = { records, clock };
      const print = fingerprint(snapshot);
      setState((prev) => (prev?.key === key && prev.print === print ? prev : { key, print, snapshot }));
    };
    void refresh();
    const timer = setInterval(() => void refresh(), LIVE_REFRESH_MS);
    // After "Clear data" (from this page or another), drop cached days and re-read at once.
    const unwatch = usageClearedAtItem.watch(() => {
      loadUsage.reset();
      void refresh();
    });
    return () => {
      cancelled = true;
      clearInterval(timer);
      unwatch();
    };
    // spanFor is derived from key by the caller.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return state?.key === key ? state.snapshot : null;
}
