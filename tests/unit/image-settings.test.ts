import { describe, expect, it } from 'vitest';
import { LEVEL_QUALITY, resolveFormat, resolveQuality } from '../../src/tools/image/compress';
import { clampQuality, scaledSize, FORMAT_INFO } from '../../src/tools/image/encode';
import { isSameFormat } from '../../src/tools/image/convert';

describe('image compression settings', () => {
  it('maps presets to quality', () => {
    expect(resolveQuality({ level: 'low', customQuality: 10 })).toBe(LEVEL_QUALITY.low);
    expect(resolveQuality({ level: 'high', customQuality: 10 })).toBe(0.5);
    expect(resolveQuality({ level: 'custom', customQuality: 42 })).toBe(0.42);
    expect(resolveQuality({ level: 'custom', customQuality: 500 })).toBe(1);
  });
  it('keeps the original format unless another is chosen', () => {
    expect(resolveFormat('png', 'original')).toBe('image/png');
    expect(resolveFormat('png', 'image/webp')).toBe('image/webp');
  });
  it('never presents PNG as lossy, and JPG has no alpha', () => {
    expect(FORMAT_INFO['image/png'].lossy).toBe(false);
    expect(FORMAT_INFO['image/jpeg'].alpha).toBe(false);
    expect(FORMAT_INFO['image/webp'].alpha).toBe(true);
  });
  it('scales dimensions only on request', () => {
    expect(scaledSize(1000, 500, 100)).toEqual({ width: 1000, height: 500 });
    expect(scaledSize(1000, 500, 50)).toEqual({ width: 500, height: 250 });
    expect(scaledSize(3, 3, 1)).toEqual({ width: 1, height: 1 });
  });
  it('clamps quality', () => {
    expect(clampQuality(2)).toBe(1);
    expect(clampQuality(0)).toBe(0.01);
    expect(clampQuality(Number.NaN)).toBe(0.8);
  });
  it('detects same-format conversions', () => {
    expect(isSameFormat('jpeg', 'image/jpeg')).toBe(true);
    expect(isSameFormat('png', 'image/jpeg')).toBe(false);
  });
});
