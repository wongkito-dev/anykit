import { describe, expect, it } from 'vitest';
import { outputFilename, sanitizeFilename, stripExtension } from '../../src/utils/download';

describe('file names', () => {
  it('removes unsafe characters', () => {
    expect(sanitizeFilename('a/b\\c:d*e?f"g<h>i|j.pdf')).toBe('a_b_c_d_e_f_g_h_i_j.pdf');
    expect(sanitizeFilename('  ..hidden.  ')).toBe('hidden');
    expect(sanitizeFilename('')).toBe('file');
  });
  it('builds output names', () => {
    expect(outputFilename('Report 2026.pdf', '-signed', 'pdf')).toBe('Report 2026-signed.pdf');
    expect(outputFilename('photo.final.PNG', '', 'webp')).toBe('photo.final.webp');
    expect(stripExtension('archive')).toBe('archive');
  });
});
