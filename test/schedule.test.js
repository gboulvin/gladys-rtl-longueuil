import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSchedule } from '../src/gtfs.js';
import { nextDepartures } from '../src/schedule.js';
import { FEED_ZIP } from './helpers.js';

const schedule = readSchedule(FEED_ZIP, ['31001', '31002']);

test('lists the next buses of a weekday, in Montréal local time', () => {
  // 13:05 UTC is 08:05 in Montréal (EST) on Monday 2026-12-21.
  const list = nextDepartures(schedule, '31001', new Date('2026-12-21T13:05:00Z'));
  assert.deepEqual(
    list.map((d) => [d.line, d.time, d.minutes, d.destination]),
    [
      ['70', '08:30', 25, 'Terminus'],
      ['70', '01:10', 1025, 'Garage, nuit'],
    ],
  );
});

test('a trip after midnight belongs to the previous service day', () => {
  // Tuesday 01:00 local: Monday's 25:10 trip leaves in 10 minutes.
  const [next] = nextDepartures(schedule, '31001', new Date('2026-12-22T06:00:00Z'));
  assert.equal(next.minutes, 10);
  assert.equal(next.time, '01:10');
});

test('a bus leaving this very minute is still listed, with 0 minutes', () => {
  const [next] = nextDepartures(schedule, '31001', new Date('2026-12-21T13:00:30Z'));
  assert.equal(next.time, '08:00');
  assert.equal(next.minutes, 0);
});

test('calendar exceptions and weekends remove the service', () => {
  assert.deepEqual(nextDepartures(schedule, '31001', new Date('2026-12-25T13:00:00Z')), []);
  assert.deepEqual(nextDepartures(schedule, '31001', new Date('2026-12-26T13:00:00Z')), []);
  assert.deepEqual(nextDepartures(schedule, 'unknown', new Date('2026-12-21T13:00:00Z')), []);
});

test('the limit caps the list, and ids are unique per bus and day', () => {
  const list = nextDepartures(schedule, '31001', new Date('2026-12-21T12:00:00Z'), 2);
  assert.equal(list.length, 2);
  assert.notEqual(list[0].id, list[1].id);
});
