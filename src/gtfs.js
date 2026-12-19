// -----------------------------------------------------------------------------
// RTL schedule data (GTFS, the open-data format of public transit).
//
// RTL publishes its timetable as dated zip files on its open-data page. This
// module finds the newest one, caches it under the writable volume, and reads
// from it only what the configured stops need (the full `stop_times.txt` is
// far too big to keep in memory as objects).
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { createLogger } from '@gladysassistant/integration-sdk';
import { readZipEntry } from './zip.js';

const logger = createLogger({ name: 'gtfs' });

export const OPEN_DATA_PAGE_URL = 'https://www.rtl-longueuil.qc.ca/en-CA/open-data/gtfs-files/';

// The page is re-read at most this often; the cached zip is kept if it is down.
export const FEED_CHECK_INTERVAL_MS = 12 * 60 * 60 * 1000;
const DOWNLOAD_TIMEOUT_MS = 120_000;

/**
 * Pick the newest feed among the zip links of the open-data page.
 * The file names carry their date (YYYYMMDD): the greatest one wins.
 * @param {string} html the open-data page
 * @param {string} baseUrl used to resolve relative links
 * @returns {string | null}
 */
export function findLatestFeedUrl(html, baseUrl = OPEN_DATA_PAGE_URL) {
  const links = [];
  for (const match of html.matchAll(/href\s*=\s*["']([^"']+\.zip(?:\?[^"']*)?)["']/gi)) {
    try {
      const url = new URL(match[1].replace(/&amp;/g, '&'), baseUrl);
      if (url.protocol === 'https:') {
        links.push(url.href);
      }
    } catch {
      // Not a usable link: skip it.
    }
  }
  const dateOf = (url) =>
    url
      .match(/(20\d{2})[-_]?(\d{2})[-_]?(\d{2})/)
      ?.slice(1)
      .join('') ?? '';
  links.sort((a, b) => dateOf(b).localeCompare(dateOf(a)) || b.localeCompare(a));
  return links[0] ?? null;
}

/**
 * Make sure a feed is cached on disk and return the path of its zip.
 * @param {{ dataDir: string, fetch?: typeof fetch, now?: () => number }} options
 */
export async function ensureFeed({ dataDir, fetch: fetchFn = fetch, now = Date.now }) {
  const dir = join(dataDir, 'gtfs');
  const zipPath = join(dir, 'feed.zip');
  const metaPath = join(dir, 'meta.json');
  await mkdir(dir, { recursive: true });

  let meta = {};
  try {
    meta = JSON.parse(await readFile(metaPath, 'utf8'));
  } catch {
    // First run, or an unreadable meta file: check the page.
  }
  const cached = await stat(zipPath).then(
    () => true,
    () => false,
  );
  if (cached && now() - (meta.checkedAt ?? 0) < FEED_CHECK_INTERVAL_MS) {
    return zipPath;
  }

  try {
    const page = await fetchFn(OPEN_DATA_PAGE_URL, { signal: AbortSignal.timeout(30_000) });
    if (!page.ok) {
      throw new Error(`open-data page answered HTTP ${page.status}`);
    }
    const url = findLatestFeedUrl(await page.text());
    if (!url) {
      throw new Error('no GTFS zip link found on the open-data page');
    }
    if (!cached || url !== meta.url) {
      logger.info(`Downloading the schedule: ${url}`);
      const zip = await fetchFn(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
      if (!zip.ok) {
        throw new Error(`schedule download answered HTTP ${zip.status}`);
      }
      const tmpPath = `${zipPath}.tmp`;
      await writeFile(tmpPath, Buffer.from(await zip.arrayBuffer()));
      await rename(tmpPath, zipPath);
    }
    await writeFile(metaPath, JSON.stringify({ url, checkedAt: now() }));
  } catch (err) {
    if (!cached) {
      throw err;
    }
    // Keep serving the cached schedule, and retry at the next interval.
    logger.warn(`Schedule update failed, using the cached one: ${err.message}`);
    await writeFile(metaPath, JSON.stringify({ ...meta, checkedAt: now() })).catch(() => {});
  }
  return zipPath;
}

// --- CSV reading --------------------------------------------------------------

/** Split one CSV line, honoring double quotes. */
export function splitCsvLine(line) {
  if (!line.includes('"')) {
    return line.split(',');
  }
  const fields = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (quoted) {
      if (char === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (char === '"') {
        quoted = false;
      } else {
        current += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      fields.push(current);
      current = '';
    } else {
      current += char;
    }
  }
  fields.push(current);
  return fields;
}

/**
 * Walk the rows of a GTFS table without turning the whole file into a string.
 * @param {Buffer | null} buffer the `.txt` file
 * @param {(row: Record<string, string>) => void} onRow
 */
function eachRow(buffer, onRow) {
  if (!buffer) {
    return;
  }
  let columns = null;
  let start = 0;
  while (start < buffer.length) {
    let end = buffer.indexOf(10, start);
    if (end < 0) {
      end = buffer.length;
    }
    const line = buffer.toString('utf8', start, end).replace(/\r$/, '');
    start = end + 1;
    if (columns === null) {
      columns = splitCsvLine(line.replace(/^\u{FEFF}/u, '')).map((name) => name.trim());
      continue;
    }
    if (line === '') {
      continue;
    }
    const values = splitCsvLine(line);
    const row = {};
    columns.forEach((name, i) => {
      row[name] = values[i] ?? '';
    });
    onRow(row);
  }
}

/** `HH:MM:SS` (hours may exceed 24 after midnight) to seconds. */
export function parseGtfsTime(text) {
  const parts = String(text).trim().split(':').map(Number);
  if (parts.length < 2 || parts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  return parts[0] * 3600 + parts[1] * 60 + (parts[2] ?? 0);
}

/**
 * Read from the zip what the given stops need.
 * @param {Buffer} zipBuffer
 * @param {string[]} stopCodes public stop codes (printed on the signs)
 * @returns {{
 *   stops: Map<string, { code: string, name: string }>,
 *   times: Map<string, { tripId: string, secs: number }[]>,
 *   trips: Map<string, { route: string, service: string, headsign: string }>,
 *   calendars: Map<string, { days: boolean[], start: string, end: string }>,
 *   exceptions: Map<string, Map<string, number>>,
 * }}
 */
export function readSchedule(zipBuffer, stopCodes) {
  const wanted = new Set(stopCodes);
  const stops = new Map();
  const idToCode = new Map();
  eachRow(readZipEntry(zipBuffer, 'stops.txt'), (row) => {
    const code = row.stop_code || row.stop_id;
    if (wanted.has(code) || wanted.has(row.stop_id)) {
      const key = wanted.has(code) ? code : row.stop_id;
      idToCode.set(row.stop_id, key);
      if (!stops.has(key)) {
        stops.set(key, { code: key, name: row.stop_name });
      }
    }
  });

  const times = new Map([...stops.keys()].map((code) => [code, []]));
  const tripIds = new Set();
  eachRow(readZipEntry(zipBuffer, 'stop_times.txt'), (row) => {
    const code = idToCode.get(row.stop_id);
    if (code === undefined) {
      return;
    }
    const secs = parseGtfsTime(row.departure_time || row.arrival_time);
    if (secs !== null) {
      times.get(code).push({ tripId: row.trip_id, secs });
      tripIds.add(row.trip_id);
    }
  });

  const routes = new Map();
  eachRow(readZipEntry(zipBuffer, 'routes.txt'), (row) => {
    routes.set(row.route_id, row.route_short_name || row.route_long_name || row.route_id);
  });
  const trips = new Map();
  eachRow(readZipEntry(zipBuffer, 'trips.txt'), (row) => {
    if (tripIds.has(row.trip_id)) {
      trips.set(row.trip_id, {
        route: routes.get(row.route_id) ?? row.route_id,
        service: row.service_id,
        headsign: row.trip_headsign ?? '',
      });
    }
  });

  const calendars = new Map();
  eachRow(readZipEntry(zipBuffer, 'calendar.txt'), (row) => {
    calendars.set(row.service_id, {
      days: ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'].map(
        (day) => row[day] === '1',
      ),
      start: row.start_date,
      end: row.end_date,
    });
  });
  const exceptions = new Map();
  eachRow(readZipEntry(zipBuffer, 'calendar_dates.txt'), (row) => {
    if (!exceptions.has(row.service_id)) {
      exceptions.set(row.service_id, new Map());
    }
    exceptions.get(row.service_id).set(row.date, Number(row.exception_type));
  });

  return { stops, times, trips, calendars, exceptions };
}
