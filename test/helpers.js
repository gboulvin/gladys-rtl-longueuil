// Test helpers: a tiny ZIP writer and a small GTFS feed. No network involved.

import { deflateRawSync } from 'node:zlib';

/** Build a ZIP archive from `{ 'name.txt': 'content' }` (deflate, CRC left to 0). */
export function makeZip(files, { store = false } = {}) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const raw = Buffer.from(content);
    const data = store ? raw : deflateRawSync(raw);
    const method = store ? 0 : 8;
    const nameBuffer = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(method, 8);
    local.writeUInt32LE(data.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(method, 10);
    central.writeUInt32LE(data.length, 20);
    central.writeUInt32LE(raw.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);
    locals.push(local, nameBuffer, data);
    centrals.push(central, nameBuffer);
    offset += local.length + nameBuffer.length + data.length;
  }
  const centralBuffer = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(Object.keys(files).length, 8);
  eocd.writeUInt16LE(Object.keys(files).length, 10);
  eocd.writeUInt32LE(centralBuffer.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, centralBuffer, eocd]);
}

// Monday 2026-12-21 is a weekday; 2026-12-25 is removed by an exception.
export const FEED_FILES = {
  'stops.txt':
    '﻿stop_id,stop_code,stop_name\r\nS1,31001,"Terminus, Longueuil"\r\nS2,31002,Boulevard Taschereau\r\nS3,99999,Elsewhere\r\n',
  'routes.txt': 'route_id,route_short_name,route_long_name\r\nR70,70,Ligne 70\r\n',
  'trips.txt':
    'route_id,service_id,trip_id,trip_headsign\r\nR70,WK,T1,Terminus\r\nR70,WK,T2,Terminus\r\nR70,WK,T3,"Garage, nuit"\r\n',
  'stop_times.txt':
    'trip_id,arrival_time,departure_time,stop_id,stop_sequence\r\n' +
    'T1,08:00:00,08:00:00,S1,1\r\nT2,08:30:00,08:30:00,S1,1\r\nT3,25:10:00,25:10:00,S1,1\r\n' +
    'T1,08:10:00,08:10:00,S2,2\r\nT1,08:20:00,08:20:00,S3,3\r\n',
  'calendar.txt':
    'service_id,monday,tuesday,wednesday,thursday,friday,saturday,sunday,start_date,end_date\r\nWK,1,1,1,1,1,0,0,20260101,20261231\r\n',
  'calendar_dates.txt': 'service_id,date,exception_type\r\nWK,20261225,2\r\n',
};

export const FEED_ZIP = makeZip(FEED_FILES);

/** A fake `fetch`: the open-data page, then the zip. Records its calls. */
export function fakeFetch({ page, zip = FEED_ZIP, failPage = false } = {}) {
  const calls = [];
  const html =
    page ??
    '<a href="/media/gtfs_20260101.zip">old</a><a href="https://example.test/gtfs_20261201.zip">new</a>';
  const fn = async (url) => {
    calls.push(String(url));
    if (String(url).endsWith('/gtfs-files/')) {
      if (failPage) {
        return { ok: false, status: 503, text: async () => '' };
      }
      return { ok: true, status: 200, text: async () => html };
    }
    return { ok: true, status: 200, arrayBuffer: async () => zip };
  };
  fn.calls = calls;
  return fn;
}
