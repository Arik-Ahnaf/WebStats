import { afterAll, beforeAll } from 'vitest';

// Tests run in Node; the project has no Node typings, so reach `process.env` through globalThis.
const env = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;

/**
 * Runs the enclosing `describe` block in an IANA timezone. Node re-reads
 * `process.env.TZ` when it is assigned, so local-time Date methods follow it.
 */
export function useTimezone(timeZone: string): void {
  const original = env.TZ;
  beforeAll(() => {
    env.TZ = timeZone;
  });
  afterAll(() => {
    if (original === undefined) delete env.TZ;
    else env.TZ = original;
  });
}

/** Switches the timezone mid-test, as when the user travels or changes the system zone. */
export function setTimezone(timeZone: string): void {
  env.TZ = timeZone;
}
