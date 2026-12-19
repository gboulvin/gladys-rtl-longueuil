// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed like the manifest.
//
// Scene TRIGGERS are the other direction: `departure_soon` is fired from the
// poll of a stop device (see src/devices/stop.js). A scene action never fires
// a trigger itself, or a scene bound to it would loop.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { findStopCode } from './devices/index.js';
import { departureText } from './messages.js';

const logger = createLogger({ name: 'scenes' });

/** A one-line summary of the upcoming departures, for the following actions. */
export function summarize(departures) {
  return departures.map((d) => `${d.time} ${departureText(d)}`).join(', ');
}

export const SCENE_ACTIONS = {
  // Returns the next bus of a stop, so the scene can announce or test it.
  async get_next_departures(gladys, { fields, config, service }) {
    const code = findStopCode(gladys, config, { external_id: fields.stop });
    if (!code) {
      throw new Error('This stop is not configured any more.');
    }
    logger.info(`Scene action get_next_departures <- ${code}`);
    const [stop] = await service.departures([code]);
    const [next] = stop.departures;
    return {
      found: Boolean(next),
      line: next?.line ?? '',
      destination: next?.destination ?? '',
      minutes: next?.minutes ?? -1,
      time: next?.time ?? '',
      summary: summarize(stop.departures),
    };
  },
};
