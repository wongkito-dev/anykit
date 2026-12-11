import { describe, expect, it } from 'vitest';
import { TOOLS } from '../../src/tool-registry';

// The router helper is re-implemented import-free here to avoid loading DOM modules.
function currentPath(hash: string): string {
  if (!hash.startsWith('#/')) return '/';
  const path = hash.slice(1).split(/[?#]/)[0] ?? '/';
  return path.length > 1 ? path.replace(/\/+$/, '') : '/';
}

describe('routes', () => {
  it('normalises hash paths', () => {
    expect(currentPath('')).toBe('/');
    expect(currentPath('#main')).toBe('/');
    expect(currentPath('#/')).toBe('/');
    expect(currentPath('#/pdf/merge/')).toBe('/pdf/merge');
    expect(currentPath('#/image?x=1')).toBe('/image');
  });

  it('registers all six tools with unique paths', () => {
    expect(TOOLS).toHaveLength(6);
    expect(new Set(TOOLS.map((tool) => tool.path)).size).toBe(6);
    expect(TOOLS.filter((tool) => tool.section === 'pdf')).toHaveLength(4);
    expect(TOOLS.filter((tool) => tool.section === 'image')).toHaveLength(2);
  });
});
