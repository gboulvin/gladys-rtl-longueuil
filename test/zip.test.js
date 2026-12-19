import { test } from 'node:test';
import assert from 'node:assert/strict';
import { listZipEntries, readZipEntry } from '../src/zip.js';
import { makeZip } from './helpers.js';

test('reads deflated and stored entries', () => {
  for (const store of [false, true]) {
    const zip = makeZip({ 'a.txt': 'hello', 'b/c.txt': 'world'.repeat(100) }, { store });
    assert.deepEqual([...listZipEntries(zip).keys()], ['a.txt', 'b/c.txt']);
    assert.equal(readZipEntry(zip, 'a.txt').toString(), 'hello');
    assert.equal(readZipEntry(zip, 'b/c.txt').toString(), 'world'.repeat(100));
  }
});

test('an absent entry is null, a non-zip is refused', () => {
  assert.equal(readZipEntry(makeZip({ 'a.txt': 'x' }), 'missing.txt'), null);
  assert.throws(() => listZipEntries(Buffer.from('not a zip at all, just some bytes')), /ZIP/);
});
