import { describe, expect, it } from 'vitest';
import { checkImageDimensions, detectFileKind, getExtension, validateFileData } from '../../src/utils/file-validation';

const bytes = (...values: number[]) => new Uint8Array(values);
const ascii = (text: string) => new TextEncoder().encode(text);

const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0);
const JPEG = bytes(0xff, 0xd8, 0xff, 0xe0, 0, 0);
const WEBP = new Uint8Array([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WEBPVP8 ')]);
const PDF = ascii('%PDF-1.7\n');

describe('detectFileKind', () => {
  it('detects real signatures', () => {
    expect(detectFileKind(PNG)).toBe('png');
    expect(detectFileKind(JPEG)).toBe('jpeg');
    expect(detectFileKind(WEBP)).toBe('webp');
    expect(detectFileKind(PDF)).toBe('pdf');
  });
  it('finds a PDF header preceded by junk', () => {
    expect(detectFileKind(new Uint8Array([...ascii('junk\n\n'), ...PDF]))).toBe('pdf');
  });
  it('rejects unknown and truncated data', () => {
    expect(detectFileKind(ascii('hello world'))).toBeNull();
    expect(detectFileKind(bytes(0x89, 0x50))).toBeNull();
    expect(detectFileKind(new Uint8Array([...ascii('RIFF'), 0, 0, 0, 0, ...ascii('WAVE')]))).toBeNull();
  });
});

describe('validateFileData', () => {
  const rules = { accept: ['pdf'] as const, maxBytes: 1000 };

  it('accepts a valid PDF', () => {
    expect(validateFileData({ name: 'a.pdf', size: 10, type: 'application/pdf', header: PDF }, rules)).toEqual({ ok: true, kind: 'pdf' });
  });
  it('never trusts the extension alone', () => {
    const result = validateFileData({ name: 'fake.pdf', size: 10, type: 'application/pdf', header: PNG }, rules);
    expect(result.ok).toBe(false);
  });
  it('accepts content-correct files with a warning when the name is wrong', () => {
    const result = validateFileData({ name: 'document.txt', size: 10, type: 'text/plain', header: PDF }, rules);
    expect(result).toMatchObject({ ok: true, kind: 'pdf' });
    expect(result.ok && result.warning).toBeTruthy();
  });
  it('rejects empty and oversized files', () => {
    expect(validateFileData({ name: 'a.pdf', size: 0, type: '', header: PDF }, rules).ok).toBe(false);
    expect(validateFileData({ name: 'a.pdf', size: 1001, type: '', header: PDF }, rules).ok).toBe(false);
  });
  it('accepts every image kind for image rules', () => {
    const imageRules = { accept: ['png', 'jpeg', 'webp'] as const, maxBytes: 1000 };
    expect(validateFileData({ name: 'a.png', size: 5, type: 'image/png', header: PNG }, imageRules)).toEqual({ ok: true, kind: 'png' });
    expect(validateFileData({ name: 'a.jpg', size: 5, type: 'image/jpeg', header: JPEG }, imageRules)).toEqual({ ok: true, kind: 'jpeg' });
    expect(validateFileData({ name: 'a.webp', size: 5, type: 'image/webp', header: WEBP }, imageRules)).toEqual({ ok: true, kind: 'webp' });
    expect(validateFileData({ name: 'a.pdf', size: 5, type: 'application/pdf', header: PDF }, imageRules).ok).toBe(false);
  });
});

describe('helpers', () => {
  it('extracts extensions', () => {
    expect(getExtension('Photo.JPEG')).toBe('jpeg');
    expect(getExtension('.hidden')).toBe('');
    expect(getExtension('noext')).toBe('');
  });
  it('limits image dimensions', () => {
    expect(checkImageDimensions(4000, 3000)).toBeNull();
    expect(checkImageDimensions(10000, 10000)).toMatch(/too large/);
    expect(checkImageDimensions(0, 10)).toMatch(/invalid/);
  });
});
