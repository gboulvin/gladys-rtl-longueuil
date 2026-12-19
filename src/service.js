// -----------------------------------------------------------------------------
// The data service: the cached schedule, and the departures computed from it.
// One instance lives for the whole process (see index.js); tests create their
// own with a fake `fetch` and a temporary data directory.
// -----------------------------------------------------------------------------

import { readFile, stat } from 'node:fs/promises';
import { ensureFeed, readSchedule } from './gtfs.js';
import { nextDepartures } from './schedule.js';

// Where the integration may write: the one writable volume of the container.
export const DEFAULT_DATA_DIR = process.env.DATA_DIR ?? '/data';

// How many upcoming departures a stop device and the widget carry.
export const DEPARTURES_PER_STOP = 5;

export function createService({ dataDir = DEFAULT_DATA_DIR, fetch: fetchFn, now = Date.now } = {}) {
  let cache = null; // { key, schedule }

  /** Read (or reuse) the schedule of the given stops. */
  async function loadSchedule(stopCodes) {
    const zipPath = await ensureFeed({ dataDir, fetch: fetchFn, now });
    const { mtimeMs } = await stat(zipPath);
    const key = `${mtimeMs}:${stopCodes.join(',')}`;
    if (cache?.key !== key) {
      cache = { key, schedule: readSchedule(await readFile(zipPath), stopCodes) };
    }
    return cache.schedule;
  }

  return {
    /** Forget the in-memory schedule (the next call re-reads the cached zip). */
    invalidate() {
      cache = null;
    },

    /**
     * Name and next departures of each stop.
     * @param {string[]} stopCodes
     * @param {Date} [at]
     * @returns {Promise<{ code: string, name: string | null, departures: object[] }[]>}
     */
    async departures(stopCodes, at = new Date(now())) {
      if (stopCodes.length === 0) {
        return [];
      }
      const schedule = await loadSchedule(stopCodes);
      return stopCodes.map((code) => ({
        code,
        name: schedule.stops.get(code)?.name ?? null,
        departures: nextDepartures(schedule, code, at, DEPARTURES_PER_STOP),
      }));
    },
  };
}
