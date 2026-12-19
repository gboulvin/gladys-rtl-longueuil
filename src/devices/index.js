// -----------------------------------------------------------------------------
// Devices of the integration: one per configured stop (see ./stop.js).
// -----------------------------------------------------------------------------

import { buildDevice, stopExternalId } from './stop.js';

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export { DEPARTURE_SOON_TRIGGER } from './stop.js';
export const SCENE_TRIGGER_KEYS = ['departure_soon'];

/**
 * Build the discovery payload for Gladys: one device per configured stop.
 * @param {Map<string, string | null>} [names] stop names read from the schedule
 */
export function buildDiscoveredDevices(gladys, config, names = new Map()) {
  return config.stops.map((code) => buildDevice(gladys, { code, name: names.get(code) ?? null }));
}

/** The stop code a polled device stands for, from its external_id. */
export function findStopCode(gladys, config, device) {
  return config.stops.find((code) => stopExternalId(gladys, code) === device.external_id);
}
