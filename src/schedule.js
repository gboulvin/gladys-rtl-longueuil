// -----------------------------------------------------------------------------
// Next departures from a schedule read by src/gtfs.js.
//
// GTFS times are local to the agency (Montréal) and belong to a "service day":
// a trip leaving at 25:10:00 on Monday's schedule leaves on Tuesday at 01:10.
// So both today's and yesterday's services are looked at.
// -----------------------------------------------------------------------------

export const TIME_ZONE = 'America/Toronto';

const DAY_MS = 24 * 60 * 60 * 1000;

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/**
 * The wall clock of Montréal, expressed as a UTC timestamp: only differences
 * between such values are meaningful, which is all the schedule needs.
 */
export function localClock(date) {
  const parts = Object.fromEntries(formatter.formatToParts(date).map((p) => [p.type, p.value]));
  return Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
}

const ymd = (ms) => new Date(ms).toISOString().slice(0, 10).replace(/-/g, '');

function runsOn(schedule, service, dayMs) {
  const date = ymd(dayMs);
  const exception = schedule.exceptions.get(service)?.get(date);
  if (exception === 1) {
    return true;
  }
  if (exception === 2) {
    return false;
  }
  const calendar = schedule.calendars.get(service);
  if (!calendar || date < calendar.start || date > calendar.end) {
    return false;
  }
  return calendar.days[new Date(dayMs).getUTCDay()];
}

const pad = (n) => String(n).padStart(2, '0');

/**
 * Upcoming departures of one stop, soonest first.
 * @param {ReturnType<import('./gtfs.js').readSchedule>} schedule
 * @param {string} stopCode
 * @param {Date} now
 * @param {number} limit
 * @returns {{ id: string, line: string, destination: string, minutes: number, time: string }[]}
 */
export function nextDepartures(schedule, stopCode, now = new Date(), limit = 5) {
  const nowLocal = localClock(now) - (localClock(now) % 60_000);
  const today = nowLocal - (nowLocal % DAY_MS);
  const found = [];
  for (const { tripId, secs } of schedule.times.get(stopCode) ?? []) {
    const trip = schedule.trips.get(tripId);
    if (!trip) {
      continue;
    }
    for (const dayMs of [today - DAY_MS, today]) {
      const departure = dayMs + secs * 1000;
      if (departure < nowLocal || !runsOn(schedule, trip.service, dayMs)) {
        continue;
      }
      const wallSecs = secs % 86400;
      found.push({
        id: `${tripId}:${ymd(dayMs)}`,
        line: trip.route,
        destination: trip.headsign,
        minutes: Math.floor((departure - nowLocal) / 60_000),
        time: `${pad(Math.floor(wallSecs / 3600))}:${pad(Math.floor((wallSecs % 3600) / 60))}`,
        departure,
      });
    }
  }
  found.sort((a, b) => a.departure - b.departure);
  return found.slice(0, limit).map((entry) => {
    const { departure: _departure, ...rest } = entry;
    return rest;
  });
}
