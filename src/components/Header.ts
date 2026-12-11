import { h, uid } from '../utils/dom';
import { THEMES, applyTheme, getStoredTheme } from '../utils/theme';

const NAV_ITEMS = [
  { href: '#/', label: 'Home', match: (path: string) => path === '/' },
  { href: '#/pdf', label: 'PDF tools', match: (path: string) => path.startsWith('/pdf') },
  { href: '#/image', label: 'Image tools', match: (path: string) => path.startsWith('/image') },
  { href: '#/privacy', label: 'Privacy', match: (path: string) => path.startsWith('/privacy') },
];

export interface HeaderHandle {
  el: HTMLElement;
  setActive(path: string): void;
}

export function createHeader(): HeaderHandle {
  const navId = uid('nav');
  const themeId = uid('theme');

  const links = NAV_ITEMS.map((item) => ({ item, el: h('a', { class: 'nav__link', attrs: { href: item.href }, text: item.label }) }));

  const toggle = h('button', {
    class: 'button button--surface button--small nav__toggle',
    attrs: { type: 'button', 'aria-expanded': 'false', 'aria-controls': navId },
    text: 'Menu',
  });

  const themeSelect = h(
    'select',
    { class: 'select select--small', attrs: { id: themeId } },
    ...THEMES.map((theme) => h('option', { attrs: { value: theme.id }, text: theme.label })),
  );
  themeSelect.value = getStoredTheme();
  themeSelect.addEventListener('change', () => applyTheme(themeSelect.value));

  const nav = h(
    'nav',
    { class: 'nav', attrs: { id: navId, 'aria-label': 'Main' } },
    h('ul', { class: 'nav__list' }, ...links.map(({ el }) => h('li', {}, el))),
    h('div', { class: 'theme-picker' }, h('label', { class: 'theme-picker__label', attrs: { for: themeId }, text: 'Theme' }), themeSelect),
  );

  const setOpen = (open: boolean) => {
    toggle.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  nav.addEventListener('click', (event) => {
    if (event.target instanceof HTMLAnchorElement) setOpen(false);
  });

  const el = h(
    'header',
    { class: 'site-header' },
    h(
      'div',
      { class: 'container site-header__inner' },
      h(
        'a',
        { class: 'logo', attrs: { href: '#/', 'aria-label': 'Anykit home' } },
        h('span', { class: 'logo__mark', attrs: { 'aria-hidden': 'true' }, text: 'A' }),
        h('span', { class: 'logo__text', text: 'Anykit' }),
      ),
      toggle,
      nav,
    ),
  );

  return {
    el,
    setActive(path) {
      for (const { item, el: anchor } of links) {
        if (item.match(path)) anchor.setAttribute('aria-current', 'page');
        else anchor.removeAttribute('aria-current');
      }
    },
  };
}
