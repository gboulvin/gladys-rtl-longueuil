// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// This file only wires the SDK to the code of src/: it instantiates the SDK,
// registers the handlers BEFORE connect(), then connects and publishes the
// devices. The Gladys supervisor provides GLADYS_HOST_API_URL,
// GLADYS_INTEGRATION_TOKEN and GLADYS_INTEGRATION_SELECTOR; the SDK reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { ACTIONS } from './src/actions.js';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, findStopCode } from './src/devices/index.js';
import { fireDepartureAlerts, publishStop } from './src/devices/stop.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { createService } from './src/service.js';
import { WIDGETS } from './src/widgets.js';

const gladys = new GladysIntegration();
const service = createService();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Buses already announced by the `departure_soon` trigger.
const announced = new Set();

// Publish one device per configured stop, named after the schedule when it is
// available (the first run downloads it: a failure must not hide the devices).
async function publishDevices() {
  const names = new Map();
  try {
    for (const stop of await service.departures(config.stops)) {
      names.set(stop.code, stop.name);
    }
  } catch (err) {
    logger.warn(`Stop names unavailable: ${err.message}`);
  }
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config, names));
}

gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishDevices();
});

// Gladys polls each stop device once a minute.
gladys.onPoll(async (device) => {
  const code = findStopCode(gladys, config, device);
  if (!code) {
    logger.debug(`onPoll skipped, unknown stop ${device.external_id}`);
    return;
  }
  const [stop] = await service.departures([code]);
  await publishStop(gladys, stop);
  await fireDepartureAlerts(gladys, stop, config.alert_minutes, announced);
});

for (const [actionKey, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(actionKey, () => handler(gladys, { config, service }));
}

for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config, service }));
}

for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config, service }));
  gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
    widget.action(gladys, { actionKey, params, settings, config, service }),
  );
}

gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  await publishDevices();
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
});

gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await publishDevices();
    await gladys.setConnectionStatus(true);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Die Initialisierung ist fehlgeschlagen, prüfen Sie die Logs der Integration.',
        es: 'La inicialización falló, revise los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the RTL Longueuil integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
