import { describe, expect, it } from 'vitest';
import { describeSizeChange, formatBytes } from '../../src/utils/file-size';

describe('formatBytes', () => {
  it('formats bytes, kilobytes and megabytes', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(1023)).toBe('1023 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(10 * 1024 * 1024)).toBe('10 MB');
    expect(formatBytes(123.4 * 1024 * 1024)).toBe('123 MB');
    // Regression: whole numbers ending in zero must keep their zeros.
    expect(formatBytes(200 * 1024 * 1024)).toBe('200 MB');
    expect(formatBytes(100 * 1024)).toBe('100 KB');
    expect(formatBytes(1.5 * 1024 * 1024)).toBe('1.5 MB');
  });
  it('handles invalid input', () => {
    expect(formatBytes(-1)).toBe('—');
    expect(formatBytes(Number.NaN)).toBe('—');
  });
});

describe('describeSizeChange', () => {
  it('reports savings', () => {
    expect(describeSizeChange(1000, 250)).toMatchObject({ smaller: true, percentSaved: 75, label: '75% smaller' });
  });
  it('reports growth honestly', () => {
    expect(describeSizeChange(1000, 1200)).toMatchObject({ smaller: false, label: '20% larger' });
  });
  it('reports no change', () => {
    expect(describeSizeChange(1000, 1000)).toMatchObject({ smaller: false, label: 'No change' });
    expect(describeSizeChange(0, 10).label).toBe('No change');
  });
});
