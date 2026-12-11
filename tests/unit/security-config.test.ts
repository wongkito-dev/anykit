import { describe, expect, it } from 'vitest';
import { CSP_DIRECTIVES, SECURITY_HEADERS, buildCsp } from '../../security.config.ts';
import vercelJson from '../../vercel.json';

interface VercelConfig {
  headers: { source: string; headers: { key: string; value: string }[] }[];
}

const vercel: VercelConfig = vercelJson;

describe('security configuration', () => {
  it('only allows same-origin sources (no third-party hosts)', () => {
    for (const value of Object.values(CSP_DIRECTIVES)) {
      expect(value).not.toMatch(/https?:|\*/);
      expect(value).not.toContain("'unsafe-inline'");
      expect(value).not.toContain("'unsafe-eval'");
    }
    expect(CSP_DIRECTIVES['object-src']).toBe("'none'");
  });

  it('omits header-only directives from the meta tag', () => {
    expect(buildCsp()).toContain('frame-ancestors');
    expect(buildCsp(true)).not.toContain('frame-ancestors');
  });

  it('keeps vercel.json in sync with security.config.ts', () => {
    const global = vercel.headers.find((entry) => entry.source === '/(.*)');
    expect(global).toBeDefined();
    for (const [key, value] of Object.entries(SECURITY_HEADERS)) {
      expect(global?.headers.find((header) => header.key === key)?.value).toBe(value);
    }
  });
});
