import { defineConfig, type Plugin } from 'vite';
import { SECURITY_HEADERS, buildCsp } from './security.config.ts';

/**
 * Adds the CSP as a <meta> tag to the production index.html so the policy
 * also applies on static hosts that cannot send custom headers.
 * (Not used in dev, because Vite's dev server injects inline styles.)
 */
function cspMetaTag(): Plugin {
  return {
    name: 'anykit-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: buildCsp(true) },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

export default defineConfig({
  // Relative base: the build works from any sub-folder on any static host.
  base: './',
  plugins: [cspMetaTag()],
  build: {
    target: 'es2022',
    sourcemap: false,
    // Avoids an inline polyfill script, keeping the CSP strict.
    modulePreload: { polyfill: false },
    chunkSizeWarningLimit: 1500,
  },
  server: {
    headers: {
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  },
  // `npm run preview` serves dist/ with the exact production headers.
  preview: {
    headers: SECURITY_HEADERS,
  },
});
