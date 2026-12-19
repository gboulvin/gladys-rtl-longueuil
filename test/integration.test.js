// Devices, scene trigger, scene action, widget and config action, against the
// SDK's fake Gladys and a fake feed: no network.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { ACTIONS } from '../src/actions.js';
import { normalizeConfig } from '../src/config.js';
import { buildDiscoveredDevices, findStopCode } from '../src/devices/index.js';
import {
  DEPARTURE_SOON_TRIGGER,
  FEATURE,
  fireDepartureAlerts,
  publishStop,
} from '../src/devices/stop.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { createService } from '../src/service.js';
import { NEXT_DEPARTURES_WIDGET, WIDGETS } from '../src/widgets.js';
import { fakeFetch } from './helpers.js';

const NOW = new Date('2026-12-21T13:25:00Z'); // Monday 08:25 in Montréal
const config = normalizeConfig({ stop_codes: '31001, 31002', alert_minutes: 10 });

async function setup(cfg = config) {
  const dataDir = await mkdtemp(join(tmpdir(), 'rtl-'));
  const service = createService({ dataDir, fetch: fakeFetch(), now: () => NOW.getTime() });
  const gladys = createFakeGladys();
  return { gladys, service, cfg };
}

test('Gladys accepts the discovery payload, one device per stop', async () => {
  const { gladys } = await setup();
  const names = new Map([['31001', 'Terminus']]);
  const devices = buildDiscoveredDevices(gladys, config, names);
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.equal(devices[0].name, 'RTL 31001 - Terminus');
  assert.equal(devices[1].name, 'RTL 31002');
  assert.equal(new Set(devices.map((d) => d.external_id)).size, 2);
});

test('every feature carries the columns Gladys needs to create it', async () => {
  const { gladys } = await setup();
  for (const device of buildDiscoveredDevices(gladys, config)) {
    for (const feature of device.features) {
      assert.ok(feature.name, 'name');
      assert.ok(Number.isFinite(feature.min) && Number.isFinite(feature.max), 'min/max');
      assert.ok(feature.min <= feature.max);
      assert.equal(typeof feature.read_only, 'boolean');
      assert.equal(typeof feature.has_feedback, 'boolean');
    }
  }
});

test('findStopCode routes a device back to its stop', async () => {
  const { gladys } = await setup();
  const [first, second] = buildDiscoveredDevices(gladys, config);
  assert.equal(findStopCode(gladys, config, first), '31001');
  assert.equal(findStopCode(gladys, config, second), '31002');
  assert.equal(findStopCode(gladys, config, { external_id: 'other' }), undefined);
});

test('a poll publishes the states of the stop', async () => {
  const { gladys, service } = await setup();
  const [stop] = await service.departures(['31001'], NOW);
  await publishStop(gladys, stop);
  const ids = gladys.externalIds('stop', '31001');
  assert.equal(gladys.fake.lastState(ids.feature(FEATURE.NEXT_MINUTES)), 5);
  assert.equal(
    gladys.fake.states.find(
      (s) => s.device_feature_external_id === ids.feature(FEATURE.NEXT_DEPARTURE),
    ).text,
    '08:30',
  );
  assert.match(
    gladys.fake.states.find((s) => s.device_feature_external_id === ids.feature(FEATURE.UPCOMING))
      .text,
    /08:30 \(5 min\) 70/,
  );
});

test('a stop without bus publishes dashes and keeps the minutes', async () => {
  const { gladys } = await setup();
  await publishStop(gladys, { code: '31001', departures: [] });
  assert.equal(gladys.fake.states.length, 3);
  assert.ok(gladys.fake.states.every((s) => s.text === '-'));
});

test('departure_soon fires once per bus within the alert delay', async () => {
  const { gladys, service } = await setup();
  const fired = new Set();
  const [stop] = await service.departures(['31001'], NOW);
  await fireDepartureAlerts(gladys, stop, 10, fired);
  await fireDepartureAlerts(gladys, stop, 10, fired);
  assert.equal(gladys.fake.sceneEvents.length, 1, 'once, not at every poll');
  assert.equal(gladys.fake.sceneEvents[0].key, DEPARTURE_SOON_TRIGGER);
  assert.deepEqual(gladys.fake.sceneEvents[0].data, {
    stop: gladys.externalIds('stop', '31001').device,
    stop_name: 'Terminus, Longueuil',
    line: '70',
    destination: 'Terminus',
    minutes: 5,
    time: '08:30',
  });
  await fireDepartureAlerts(gladys, stop, 2, new Set());
  assert.equal(gladys.fake.sceneEvents.length, 1, 'a bus beyond the delay fires nothing');
});

test('the get_next_departures scene action returns the declared outputs', async () => {
  const { gladys, service } = await setup();
  const stop = gladys.externalIds('stop', '31001').device;
  const out = await SCENE_ACTIONS.get_next_departures(gladys, {
    fields: { stop },
    config,
    service,
  });
  assert.equal(out.found, true);
  assert.equal(out.line, '70');
  assert.equal(typeof out.minutes, 'number');
  assert.match(out.summary, /70 → Terminus/);
  await assert.rejects(
    SCENE_ACTIONS.get_next_departures(gladys, { fields: { stop: 'x' }, config, service }),
    /not configured/,
  );
});

test('the next_departures widget renders valid content, for every language', async () => {
  const { gladys, service } = await setup();
  const widget = WIDGETS[NEXT_DEPARTURES_WIDGET];
  for (const language of ['en', 'fr', 'de', 'es']) {
    const content = await widget.get(gladys, { settings: {}, language, config, service });
    assert.deepEqual(validateWidgetContent(content), []);
  }
  const content = await widget.get(gladys, {
    settings: { stop: gladys.externalIds('stop', '31002').device },
    language: 'en',
    config,
    service,
  });
  assert.equal(content.components[0].text, 'Boulevard Taschereau');
});

test('the widget explains an empty configuration, and its refresh button works', async () => {
  const { gladys, service } = await setup();
  const widget = WIDGETS[NEXT_DEPARTURES_WIDGET];
  const empty = await widget.get(gladys, { settings: {}, config: normalizeConfig(), service });
  assert.deepEqual(validateWidgetContent(empty), []);
  assert.equal(empty.components[0].type, 'text');

  const content = await widget.get(gladys, { settings: {}, language: 'en', config, service });
  const button = content.components.find((c) => c.type === 'button');
  const toast = await widget.action(gladys, { actionKey: button.action.key, service });
  assert.ok(toast.en);
  await assert.rejects(widget.action(gladys, { actionKey: 'nope', service }), /Unknown/);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'a refresh never fires a scene event');
});

test('the check_schedule action reports each stop in four languages', async () => {
  const { gladys, service } = await setup();
  const message = await ACTIONS.check_schedule(gladys, {
    config: normalizeConfig({ stop_codes: '31001, 77777' }),
    service,
  });
  for (const lang of ['en', 'fr', 'de', 'es']) {
    assert.match(message[lang], /31001 Terminus, Longueuil/);
    assert.match(message[lang], /77777: /);
  }
  assert.ok((await ACTIONS.check_schedule(gladys, { config: normalizeConfig(), service })).fr);
});
