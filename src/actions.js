// -----------------------------------------------------------------------------
// Manifest actions (buttons of the Configuration screen), keyed like the
// manifest `actions` field. The resolved message is shown under the button.
// -----------------------------------------------------------------------------

import { MESSAGES, perLanguage } from './messages.js';

export const ACTIONS = {
  // Download the schedule if needed and check every configured stop in it.
  async check_schedule(gladys, { config, service }) {
    if (config.stops.length === 0) {
      return MESSAGES.noStop;
    }
    const stops = await service.departures(config.stops);
    return perLanguage((lang) =>
      stops
        .map((stop) => {
          if (stop.name === null) {
            return `${stop.code}: ${MESSAGES.unknownStop[lang]}`;
          }
          const next = stop.departures[0];
          return `${stop.code} ${stop.name}: ${next ? `${next.line} ${next.minutes} ${MESSAGES.minutesShort[lang]}` : MESSAGES.noDeparture[lang]}`;
        })
        .join(' / '),
    );
  },
};
