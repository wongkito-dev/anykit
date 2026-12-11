import { describe, expect, it } from 'vitest';
import { crc32, createZip, uniqueNames } from '../../src/utils/zip';

function readEntries(zip: Uint8Array) {
  const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
  const end = zip.length - 22;
  expect(view.getUint32(end, true)).toBe(0x06054b50);
  const count = view.getUint16(end + 10, true);
  let pointer = view.getUint32(end + 16, true);
  const entries: { name: string; data: Uint8Array; crc: number }[] = [];
  for (let i = 0; i < count; i++) {
    expect(view.getUint32(pointer, true)).toBe(0x02014b50);
    const crc = view.getUint32(pointer + 16, true);
    const size = view.getUint32(pointer + 20, true);
    const nameLength = view.getUint16(pointer + 28, true);
    const localOffset = view.getUint32(pointer + 42, true);
    const name = new TextDecoder().decode(zip.subarray(pointer + 46, pointer + 46 + nameLength));
    expect(view.getUint32(localOffset, true)).toBe(0x04034b50);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const dataStart = localOffset + 30 + localNameLength;
    entries.push({ name, crc, data: zip.subarray(dataStart, dataStart + size) });
    pointer += 46 + nameLength;
  }
  return entries;
}

describe('crc32', () => {
  it('matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
});

describe('createZip', () => {
  it('stores files that can be read back', () => {
    const a = new TextEncoder().encode('hello');
    const b = new Uint8Array([0, 1, 2, 3, 255]);
    const entries = readEntries(createZip([{ name: 'a.txt', data: a }, { name: 'ünïcode.bin', data: b }]));
    expect(entries.map((entry) => entry.name)).toEqual(['a.txt', 'ünïcode.bin']);
    expect(Array.from(entries[0]?.data ?? [])).toEqual(Array.from(a));
    expect(Array.from(entries[1]?.data ?? [])).toEqual(Array.from(b));
    expect(entries[0]?.crc).toBe(crc32(a));
  });
  it('de-duplicates file names', () => {
    expect(uniqueNames(['a.pdf', 'a.pdf', 'A.pdf', 'b'])).toEqual(['a.pdf', 'a (2).pdf', 'A (3).pdf', 'b']);
  });
});
