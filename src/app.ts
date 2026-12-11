import { createFooter } from './components/Footer';
import { createHeader } from './components/Header';
import { TOOLS } from './tool-registry';
import type { View } from './types';
import { h } from './utils/dom';
import { ResourceScope } from './utils/memory';
import homePage from './pages/home';
import pdfPage from './pages/pdf';
import imagePage from './pages/image';
import privacyPage from './pages/privacy';
import notFoundPage from './pages/not-found';

type Loader = () => View | Promise<View>;

const ROUTES = new Map<string, Loader>([
  ['/', () => homePage],
  ['/pdf', () => pdfPage],
  ['/image', () => imagePage],
  ['/privacy', () => privacyPage],
  ...TOOLS.map((tool): [string, Loader] => [tool.path, tool.load]),
]);

/**
 * Hash-based routes (#/pdf/merge) work on every static host (Vercel, Nginx,
 * Apache, file shares) without server rewrite rules.
 */
export function currentPath(hash = window.location.hash): string {
  if (!hash.startsWith('#/')) return '/';
  const path = hash.slice(1).split(/[?#]/)[0] ?? '/';
  return path.length > 1 ? path.replace(/\/+$/, '') : '/';
}

export function startApp(root: HTMLElement): void {
  const header = createHeader();
  const main = h('main', { class: 'site-main', attrs: { id: 'main', tabindex: -1 } });
  root.replaceChildren(header.el, main, createFooter());

  let scope: ResourceScope | null = null;
  let navigation = 0;
  let firstRender = true;

  const render = async () => {
    const token = ++navigation;
    const path = currentPath();
    header.setActive(path);

    // Leaving a page releases every file, preview URL and buffer it held.
    scope?.dispose();
    const pageScope = new ResourceScope();
    scope = pageScope;

    main.replaceChildren(h('p', { class: 'container loading', attrs: { role: 'status' }, text: 'Loading…' }));
    let view: View;
    try {
      view = await (ROUTES.get(path) ?? (() => notFoundPage))();
    } catch {
      if (token !== navigation) return;
      main.replaceChildren(
        h(
          'div',
          { class: 'container' },
          h('h1', { text: 'This tool could not be loaded' }),
          h('p', { text: 'Check your connection (the app itself must be loaded once) and reload the page.' }),
        ),
      );
      return;
    }
    if (token !== navigation) return;

    main.replaceChildren();
    document.title = path === '/' ? 'Anykit — Your Files. Your Device. Your Control.' : `${view.title} — Anykit`;
    try {
      await view.mount(main, pageScope);
    } catch {
      if (token !== navigation) return;
      main.replaceChildren(h('div', { class: 'container section' }, h('h1', { text: 'Something went wrong' }), h('p', { text: 'This page could not be displayed. Please reload and try again.' })));
    }
    if (token !== navigation) return;

    if (!firstRender) {
      window.scrollTo(0, 0);
      const heading = main.querySelector<HTMLElement>('h1');
      (heading ?? main).focus({ preventScroll: true });
    }
    firstRender = false;
  };

  window.addEventListener('hashchange', () => void render());
  void render();
}
