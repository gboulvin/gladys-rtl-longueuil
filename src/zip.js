// -----------------------------------------------------------------------------
// Minimal ZIP reader (stored and deflate entries), so the integration needs no
// dependency beyond the SDK. It reads the central directory at the end of the
// archive, which is the only reliable index of a ZIP file.
// -----------------------------------------------------------------------------

import { inflateRawSync } from 'node:zlib';

const EOCD_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;

/**
 * List the entries of a ZIP archive.
 * @param {Buffer} buffer the whole archive
 * @returns {Map<string, { method: number, compressedSize: number, offset: number }>}
 */
export function listZipEntries(buffer) {
  // The end-of-central-directory record is at most 22 + 65535 bytes from the end.
  let eocd = -1;
  const lowest = Math.max(0, buffer.length - 22 - 0xffff);
  for (let i = buffer.length - 22; i >= lowest; i -= 1) {
    if (buffer.readUInt32LE(i) === EOCD_SIGNATURE) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) {
    throw new Error('Not a ZIP archive');
  }
  const count = buffer.readUInt16LE(eocd + 10);
  let pos = buffer.readUInt32LE(eocd + 16);
  const entries = new Map();
  for (let i = 0; i < count; i += 1) {
    if (buffer.readUInt32LE(pos) !== CENTRAL_SIGNATURE) {
      throw new Error('Corrupted ZIP central directory');
    }
    const method = buffer.readUInt16LE(pos + 10);
    const compressedSize = buffer.readUInt32LE(pos + 20);
    const nameLength = buffer.readUInt16LE(pos + 28);
    const extraLength = buffer.readUInt16LE(pos + 30);
    const commentLength = buffer.readUInt16LE(pos + 32);
    const offset = buffer.readUInt32LE(pos + 42);
    const name = buffer.toString('utf8', pos + 46, pos + 46 + nameLength);
    entries.set(name, { method, compressedSize, offset });
    pos += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}

/**
 * Extract one entry of a ZIP archive, or `null` when it is absent.
 * @param {Buffer} buffer the whole archive
 * @param {string} name entry name, e.g. `stops.txt`
 * @returns {Buffer | null}
 */
export function readZipEntry(buffer, name) {
  const entry = listZipEntries(buffer).get(name);
  if (!entry) {
    return null;
  }
  if (buffer.readUInt32LE(entry.offset) !== LOCAL_SIGNATURE) {
    throw new Error('Corrupted ZIP local header');
  }
  const nameLength = buffer.readUInt16LE(entry.offset + 26);
  const extraLength = buffer.readUInt16LE(entry.offset + 28);
  const start = entry.offset + 30 + nameLength + extraLength;
  const data = buffer.subarray(start, start + entry.compressedSize);
  if (entry.method === 0) {
    return data;
  }
  if (entry.method === 8) {
    return inflateRawSync(data);
  }
  throw new Error(`Unsupported ZIP compression method ${entry.method}`);
}
