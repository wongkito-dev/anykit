/**
 * Single source of truth for Anykit's security headers.
 *
 * Used by:
 *  - vite.config.ts  (preview server headers + CSP <meta> injected at build)
 *  - tests/unit/security-config.test.ts (keeps vercel.json in sync)
 *  - deploy/nginx.conf and deploy/apache.htaccess mirror these values.
 */

/** CSP directives. Everything is same-origin; no third-party hosts at all. */
export const CSP_DIRECTIVES: Record<string, string> = {
  'default-src': "'self'",
  // 'wasm-unsafe-eval' lets PDF.js compile its bundled WebAssembly image
  // decoders. It does NOT allow eval() of JavaScript.
  'script-src': "'self' 'wasm-unsafe-eval'",
  'worker-src': "'self' blob:",
  // The PDF.js worker fetches its own bundled fonts/wasm from 'self'.
  'connect-src': "'self' blob: data:",
  'img-src': "'self' blob: data:",
  'style-src': "'self'",
  'font-src': "'self' data:",
  'object-src': "'none'",
  'base-uri': "'self'",
  'form-action': "'none'",
  'frame-ancestors': "'none'",
  'manifest-src': "'self'",
};

/** Directives that browsers ignore (with a console warning) in a <meta> tag. */
const HEADER_ONLY_DIRECTIVES = new Set(['frame-ancestors']);

export function buildCsp(forMetaTag = false): string {
  return Object.entries(CSP_DIRECTIVES)
    .filter(([name]) => !(forMetaTag && HEADER_ONLY_DIRECTIVES.has(name)))
    .map(([name, value]) => `${name} ${value}`)
    .join('; ');
}

export const SECURITY_HEADERS: Record<string, string> = {
  'Content-Security-Policy': buildCsp(),
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy':
    'camera=(), microphone=(), geolocation=(), payment=(), usb=(), serial=(), bluetooth=(), hid=(), interest-cohort=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
};
