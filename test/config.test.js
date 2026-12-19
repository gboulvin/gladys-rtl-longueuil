import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_STOPS, normalizeConfig, parseStopCodes } from '../src/config.js';

test('parseStopCodes splits, trims, deduplicates and caps the list', () => {
  assert.deepEqual(parseStopCodes('31001, 31002;31001  31003'), ['31001', '31002', '31003']);
  assert.deepEqual(parseStopCodes('a b c d e f g'), ['a', 'b', 'c', 'd', 'e'].slice(0, MAX_STOPS));
  assert.deepEqual(parseStopCodes('ok, bad!code, ../x'), ['ok']);
  assert.deepEqual(parseStopCodes(undefined), []);
});

test('normalizeConfig applies the defaults and clamps the alert delay', () => {
  const empty = normalizeConfig();
  assert.deepEqual(empty.stops, []);
  assert.equal(empty.alert_minutes, 10);
  assert.equal(normalizeConfig({ alert_minutes: '5' }).alert_minutes, 5);
  assert.equal(normalizeConfig({ alert_minutes: 500 }).alert_minutes, 60);
  assert.equal(normalizeConfig({ alert_minutes: 'abc' }).alert_minutes, 10);
  assert.deepEqual(normalizeConfig({ stop_codes: '31001, 31002' }).stops, ['31001', '31002']);
});
