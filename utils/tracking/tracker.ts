/**
 * The time-tracking state machine. It is pure: each `step` takes the saved
 * state, the current time and the domain the user is looking at right now (or
 * null when nothing should be counted), and returns the new state plus the
 * usage to add to the database. The background service feeds it browser
 * events and a heartbeat; tests feed it a fake clock.
 *
 * Time is credited between consecutive observations of the same domain. The
 * open session lives in the database and is rewritten on every heartbeat, so
 * when the service worker is suspended, the browser closes or it crashes, at
 * most one heartbeat (HEARTBEAT_MS) of time is lost:
 *
 * - Service worker suspended while the browser kept running: the next step
 *   continues the session and credits the gap, as long as it is no longer
 *   than MAX_GAP_MS.
 * - Browser restarted, crashed, or the extension reloaded (`freshStart`): the
 *   session is closed at its last heartbeat and nothing after it is counted.
 * - A gap longer than MAX_GAP_MS (computer asleep, timers frozen) or a clock
 *   that jumped backwards: the session is closed at its last heartbeat.
 *
 * Idle time: while the user is idle on a tracked page (see `observe.ts`), the
 * time goes into a separate idle run on that domain. It is stored as `idleMs`,
 * apart from active `ms`, so totals, limits and charts of active time do not
 * change. Idle runs add no visits and do not split up the visit around them.
 *
 * Visits: a visit starts when the user starts looking at a domain, unless they
 * were last looking at the same domain less than VISIT_GAP_MS ago (so a short
 * pause, an untracked page or switching between two tabs of one site does not
 * add visits). Runs shorter than MIN_VISIT_MS, such as tabbing past a page,
 * add time but no visit.
 */
import { localDateKey, localHour, splitByLocalHour } from './local-time';

/** How often the background re-checks the active tab and saves the session while tracking. */
export const HEARTBEAT_MS = 5_000;
/** How often an open session's time is written to the usage table. */
export const FLUSH_MS = 60_000;
/**
 * Longest gap between two observations still counted as continuous. Covers the
 * one-minute fallback alarm that wakes a suspended background (Firefox event
 * pages, or a Chromium service worker that was stopped despite the heartbeat).
 */
export const MAX_GAP_MS = 90_000;
/** Returning to the same domain within this long continues the previous visit. */
export const VISIT_GAP_MS = 30 * 60_000;
/** Shortest run that counts as a visit. */
export const MIN_VISIT_MS = 2_000;

export interface OpenSession {
  domain: string;
  /** When this run on the domain started. */
  startedAt: number;
  /** Last time the domain was observed as active. Time up to here is real. */
  lastSeenAt: number;
  /** Time up to which this run is already written to the usage table. */
  flushedUntil: number;
  /** pending: a new visit not written yet; counted: written; none: continues an earlier visit. */
  visit: 'pending' | 'counted' | 'none';
  /** True for an idle run: its time is idle time. Missing in states saved before idle time existed. */
  idle?: boolean;
}

export interface TrackerState {
  version: 1;
  session: OpenSession | null;
  /** The last domain that was tracked and when that run ended, for visit counting. */
  lastRun: { domain: string; endedAt: number } | null;
}

/** Time and visits to add to one hourly usage bucket. */
export interface UsageDelta {
  /** Local calendar date, "YYYY-MM-DD". */
  date: string;
  /** Local hour of day, 0–23. */
  hour: number;
  domain: string;
  /** Active time. */
  ms: number;
  /** Idle time: the domain was in front, but the user was away from the keyboard and mouse. */
  idleMs: number;
  visits: number;
}

export interface StepInput {
  now: number;
  /** Domain being looked at right now, or null when nothing should be counted. */
  domain: string | null;
  /** True when the user is idle on `domain`, so its time is idle time. */
  idle?: boolean;
  /** True on the first step after the browser or extension (re)started. */
  freshStart: boolean;
}

export interface StepResult {
  state: TrackerState;
  /** Usage to add to the database, merged per bucket. */
  deltas: UsageDelta[];
  /** Whether the state or usage changed and must be saved. */
  changed: boolean;
}

export const INITIAL_STATE: TrackerState = { version: 1, session: null, lastRun: null };

/** Returns a valid tracker state from whatever was stored, falling back to the initial state. */
export function restoreState(value: unknown): TrackerState {
  if (!value || typeof value !== 'object') return INITIAL_STATE;
  const v = value as Partial<TrackerState>;
  if (v.version !== 1) return INITIAL_STATE;
  const s = v.session;
  const session =
    s &&
    typeof s.domain === 'string' &&
    Number.isFinite(s.startedAt) &&
    Number.isFinite(s.lastSeenAt) &&
    Number.isFinite(s.flushedUntil) &&
    s.startedAt <= s.flushedUntil &&
    s.flushedUntil <= s.lastSeenAt &&
    (s.visit === 'pending' || s.visit === 'counted' || s.visit === 'none') &&
    (s.idle === undefined || typeof s.idle === 'boolean')
      ? { ...s }
      : null;
  const r = v.lastRun;
  const lastRun = r && typeof r.domain === 'string' && Number.isFinite(r.endedAt) ? { ...r } : null;
  return { version: 1, session, lastRun };
}

/** Advances the tracker to `input.now`. */
export function step(prev: TrackerState, input: StepInput): StepResult {
  const { now, domain, freshStart } = input;
  const idle = domain !== null && input.idle === true;
  const deltas: UsageDelta[] = [];
  let session = prev.session;
  let lastRun = prev.lastRun;
  let changed = false;

  const end = (s: OpenSession, at: number) => {
    deltas.push(...flushSession(s, at).deltas);
    // Idle runs, and runs too short for a visit, don't break up the visit around them.
    if (!s.idle && (at - s.startedAt >= MIN_VISIT_MS || lastRun?.domain === s.domain)) {
      lastRun = { domain: s.domain, endedAt: at };
    }
    session = null;
    changed = true;
  };

  if (session) {
    const gap = now - session.lastSeenAt;
    if (freshStart || gap < 0 || gap > MAX_GAP_MS) {
      end(session, session.lastSeenAt);
    } else {
      session = { ...session, lastSeenAt: now };
      changed = true;
      if (domain !== session.domain || idle !== (session.idle === true)) {
        end(session, now);
      } else if (now - session.flushedUntil >= FLUSH_MS) {
        const flushed = flushSession(session, now);
        session = flushed.session;
        deltas.push(...flushed.deltas);
      }
    }
  }

  if (!session && domain) {
    const continues =
      idle ||
      (lastRun !== null && lastRun.domain === domain && now >= lastRun.endedAt && now - lastRun.endedAt < VISIT_GAP_MS);
    session = {
      domain,
      startedAt: now,
      lastSeenAt: now,
      flushedUntil: now,
      visit: continues ? 'none' : 'pending',
      ...(idle ? { idle: true } : {}),
    };
    changed = true;
  }

  return { state: { version: 1, session, lastRun }, deltas: mergeDeltas(deltas), changed };
}

/** The usage of `s` from its last flush up to `until`, and the session after writing it. */
function flushSession(s: OpenSession, until: number): { session: OpenSession; deltas: UsageDelta[] } {
  const session = { ...s };
  const deltas: UsageDelta[] = [];
  if (until > session.flushedUntil) {
    for (const piece of splitByLocalHour(session.flushedUntil, until)) {
      const { date, hour, ms } = piece;
      deltas.push(
        session.idle
          ? { date, hour, domain: session.domain, ms: 0, idleMs: ms, visits: 0 }
          : { date, hour, domain: session.domain, ms, idleMs: 0, visits: 0 },
      );
    }
    session.flushedUntil = until;
  }
  if (session.visit === 'pending' && until - session.startedAt >= MIN_VISIT_MS) {
    const { startedAt } = session;
    deltas.push({ date: localDateKey(startedAt), hour: localHour(startedAt), domain: session.domain, ms: 0, idleMs: 0, visits: 1 });
    session.visit = 'counted';
  }
  return { session, deltas };
}

/**
 * Usage of the open session that is not in the database yet: from its last
 * flush to its last heartbeat. Add this to stored usage to show live totals.
 */
export function unflushedUsage(state: TrackerState): UsageDelta[] {
  return state.session ? mergeDeltas(flushSession(state.session, state.session.lastSeenAt).deltas) : [];
}

/** Sums deltas that fall in the same bucket. */
export function mergeDeltas(deltas: UsageDelta[]): UsageDelta[] {
  const byKey = new Map<string, UsageDelta>();
  for (const d of deltas) {
    const key = `${d.date}|${d.hour}|${d.domain}`;
    const prev = byKey.get(key);
    if (prev) {
      prev.ms += d.ms;
      prev.idleMs += d.idleMs;
      prev.visits += d.visits;
    } else {
      byKey.set(key, { ...d });
    }
  }
  return [...byKey.values()];
}
