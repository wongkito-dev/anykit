import { h, link } from '../utils/dom';

export function createFooter(): HTMLElement {
  return h(
    'footer',
    { class: 'site-footer' },
    h(
      'div',
      { class: 'container site-footer__inner' },
      h(
        'p',
        { class: 'site-footer__brand' },
        h('strong', { text: 'Anykit' }),
        ' — your files are processed on your device and never uploaded.',
      ),
      h(
        'ul',
        { class: 'site-footer__links' },
        h('li', {}, link('#/pdf', 'PDF tools')),
        h('li', {}, link('#/image', 'Image tools')),
        h('li', {}, link('#/privacy', 'Privacy & security')),
      ),
      h('p', { class: 'site-footer__note', text: 'No accounts. No tracking. No database. No server-side file storage.' }),
    ),
  );
}
