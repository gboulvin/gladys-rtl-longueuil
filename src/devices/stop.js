// -----------------------------------------------------------------------------
// Device type: BUS STOP.
// One read-only device per configured stop, identified by the public stop code
// printed on the sign (stable for years, unlike a label or an internal id).
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { departureText } from '../messages.js';

export const DEVICE_TYPE = 'stop';
export const DEPARTURE_SOON_TRIGGER = 'departure_soon';

const logger = createLogger({ name: DEVICE_TYPE });

// Feature keys, kept in one place so discovery and polling always agree.
export const FEATURE = {
  NEXT_MINUTES: 'next_minutes',
  NEXT_DEPARTURE: 'next_departure',
  NEXT_LINE: 'next_line',
  UPCOMING: 'upcoming',
};

// A text state longer than this is cut: Gladys stores it in a bounded column.
const MAX_TEXT = 255;

export function stopExternalId(gladys, code) {
  return gladys.externalIds(DEVICE_TYPE, code).device;
}

/** Discovery payload of one stop; `name` is the stop name of the schedule. */
export function buildDevice(gladys, { code, name }) {
  const ids = gladys.externalIds(DEVICE_TYPE, code);
  const text = (key, label) => ({
    name: label,
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.TEXT,
    type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
    min: 0,
    max: 0,
    read_only: true,
    has_feedback: false,
    keep_history: false,
  });
  return {
    name: name ? `RTL ${code} - ${name}` : `RTL ${code}`,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Minutes to the next bus',
        external_id: ids.feature(FEATURE.NEXT_MINUTES),
        category: DEVICE_FEATURE_CATEGORIES.DURATION,
        type: DEVICE_FEATURE_TYPES.DURATION.INTEGER,
        unit: DEVICE_FEATURE_UNITS.MINUTES,
        min: 0,
        max: 1440,
        read_only: true,
        has_feedback: false,
        keep_history: false,
      },
      text(FEATURE.NEXT_DEPARTURE, 'Next departure'),
      text(FEATURE.NEXT_LINE, 'Next line'),
      text(FEATURE.UPCOMING, 'Upcoming departures'),
    ],
  };
}

/** One line per bus: "12 min · 70 → Terminus". */
export function upcomingText(departures) {
  return departures
    .map((d) => `${d.time} (${d.minutes} min) ${departureText(d)}`)
    .join(' | ')
    .slice(0, MAX_TEXT);
}

/** Publish the states of a stop in one batch. */
export async function publishStop(gladys, { code, departures }) {
  const ids = gladys.externalIds(DEVICE_TYPE, code);
  const [next] = departures;
  const states = [
    {
      device_feature_external_id: ids.feature(FEATURE.NEXT_DEPARTURE),
      text: next ? next.time : '-',
    },
    {
      device_feature_external_id: ids.feature(FEATURE.NEXT_LINE),
      text: next ? departureText(next).slice(0, MAX_TEXT) : '-',
    },
    {
      device_feature_external_id: ids.feature(FEATURE.UPCOMING),
      text: next ? upcomingText(departures) : '-',
    },
  ];
  // A number cannot say "no bus": the last value stays until the next one.
  if (next) {
    states.push({
      device_feature_external_id: ids.feature(FEATURE.NEXT_MINUTES),
      state: next.minutes,
    });
  }
  await gladys.publishStates(states);
}

/**
 * Fire `departure_soon` once per bus that is within the alert delay.
 * `fired` remembers the buses already announced (a Set kept by the caller).
 */
export async function fireDepartureAlerts(gladys, stop, alertMinutes, fired) {
  const device = stopExternalId(gladys, stop.code);
  for (const departure of stop.departures) {
    const key = `${stop.code}|${departure.id}`;
    if (departure.minutes > alertMinutes || fired.has(key)) {
      continue;
    }
    fired.add(key);
    logger.info(`departure_soon -> line ${departure.line} at stop ${stop.code}`);
    await gladys.publishSceneEvent(DEPARTURE_SOON_TRIGGER, {
      stop: device,
      stop_name: stop.name ?? stop.code,
      line: departure.line,
      destination: departure.destination,
      minutes: departure.minutes,
      time: departure.time,
    });
  }
  // Departed buses never come back: keep the memory small.
  if (fired.size > 500) {
    [...fired].slice(0, fired.size - 250).forEach((key) => fired.delete(key));
  }
}
