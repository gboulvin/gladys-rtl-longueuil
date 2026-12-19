import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  FEED_CHECK_INTERVAL_MS,
  ensureFeed,
  findLatestFeedUrl,
  parseGtfsTime,
  readSchedule,
  splitCsvLine,
} from '../src/gtfs.js';
import { FEED_ZIP, fakeFetch } from './helpers.js';

test('findLatestFeedUrl picks the newest dated zip and resolves relative links', () => {
  const html =
    '<a href="/a/gtfs_20250601.zip">x</a><a href="/a/gtfs_20261201.zip?v=1">y</a><a href="/b.pdf">z</a>';
  assert.equal(
    findLatestFeedUrl(html, 'https://rtl.test/page/'),
    'https://rtl.test/a/gtfs_20261201.zip?v=1',
  );
  assert.equal(findLatestFeedUrl('<p>nothing</p>'), null);
});

test('CSV helpers handle quotes and 25:10 style times', () => {
  assert.deepEqual(splitCsvLine('a,"b, ""c""",d'), ['a', 'b, "c"', 'd']);
  assert.equal(parseGtfsTime('25:10:00'), 25 * 3600 + 600);
  assert.equal(parseGtfsTime('oops'), null);
});

test('readSchedule keeps only the wanted stops', () => {
  const schedule = readSchedule(FEED_ZIP, ['31001', 'nope']);
  assert.deepEqual([...schedule.stops.keys()], ['31001']);
  assert.equal(schedule.stops.get('31001').name, 'Terminus, Longueuil');
  assert.equal(schedule.times.get('31001').length, 3);
  assert.equal(schedule.trips.get('T1').route, '70');
  assert.equal(schedule.exceptions.get('WK').get('20261225'), 2);
});

test('ensureFeed downloads once, then serves the cache until the interval', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'rtl-'));
  const fetchFn = fakeFetch();
  let clock = 1_000_000;
  const options = { dataDir, fetch: fetchFn, now: () => clock };
  const path = await ensureFeed(options);
  assert.deepEqual(await readFile(path), FEED_ZIP);
  assert.equal(fetchFn.calls.length, 2);
  assert.ok(fetchFn.calls[1].endsWith('gtfs_20261201.zip'), 'the newest link is downloaded');

  await ensureFeed(options);
  assert.equal(fetchFn.calls.length, 2, 'cache still fresh: no request');

  clock += FEED_CHECK_INTERVAL_MS + 1;
  await ensureFeed(options);
  assert.equal(
    fetchFn.calls.length,
    3,
    'the page is re-read, the same zip is not downloaded again',
  );
});

test('ensureFeed keeps the cached zip when the page is down, and fails without cache', async () => {
  const dataDir = await mkdtemp(join(tmpdir(), 'rtl-'));
  await assert.rejects(ensureFeed({ dataDir, fetch: fakeFetch({ failPage: true }) }), /503/);

  let clock = 1_000_000;
  await ensureFeed({ dataDir, fetch: fakeFetch(), now: () => clock });
  clock += FEED_CHECK_INTERVAL_MS + 1;
  const path = await ensureFeed({
    dataDir,
    fetch: fakeFetch({ failPage: true }),
    now: () => clock,
  });
  assert.deepEqual(await readFile(path), FEED_ZIP);
  await writeFile(join(dataDir, 'gtfs', 'meta.json'), 'not json');
  await ensureFeed({ dataDir, fetch: fakeFetch(), now: () => clock });
});
