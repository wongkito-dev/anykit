import { describe, expect, it } from 'vitest';
import { PageRangeError, formatPageRanges, parsePageRanges } from '../../src/utils/page-range';

describe('parsePageRanges', () => {
  it('parses the examples from the plan', () => {
    expect(parsePageRanges('1-5', 20)).toEqual([1, 2, 3, 4, 5]);
    expect(parsePageRanges('2, 4, 6', 20)).toEqual([2, 4, 6]);
    expect(parsePageRanges('1-3, 7, 9-12', 20)).toEqual([1, 2, 3, 7, 9, 10, 11, 12]);
  });
  it('supports open-ended ranges, spaces, duplicates and en dashes', () => {
    expect(parsePageRanges('8-', 10)).toEqual([8, 9, 10]);
    expect(parsePageRanges(' 3 - 4 ,3,  1 ', 10)).toEqual([1, 3, 4]);
    expect(parsePageRanges('2–3', 10)).toEqual([2, 3]);
  });
  it('returns an empty selection for empty input', () => {
    expect(parsePageRanges('   ', 10)).toEqual([]);
  });
  it('rejects invalid input', () => {
    expect(() => parsePageRanges('0', 10)).toThrow(PageRangeError);
    expect(() => parsePageRanges('11', 10)).toThrow(/outside/);
    expect(() => parsePageRanges('5-3', 10)).toThrow(/backwards/);
    expect(() => parsePageRanges('a-b', 10)).toThrow(PageRangeError);
    expect(() => parsePageRanges('1-2-3', 10)).toThrow(PageRangeError);
  });
});

describe('formatPageRanges', () => {
  it('compresses consecutive pages', () => {
    expect(formatPageRanges([1, 2, 3, 5, 7, 8])).toBe('1-3, 5, 7-8');
    expect(formatPageRanges([4])).toBe('4');
    expect(formatPageRanges([])).toBe('');
  });
  it('round-trips with the parser', () => {
    const pages = [1, 2, 3, 7, 9, 10, 11, 12];
    expect(parsePageRanges(formatPageRanges(pages), 12)).toEqual(pages);
  });
});
