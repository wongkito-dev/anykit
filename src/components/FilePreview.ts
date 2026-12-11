import { h } from '../utils/dom';

export type InfoRow = [label: string, value: string];

/** A compact definition list showing facts about a file or a result. */
export function fileInfoPanel(rows: readonly InfoRow[], className = ''): HTMLElement {
  return h(
    'dl',
    { class: `file-info ${className}`.trim() },
    ...rows.flatMap(([label, value]) => [h('dt', { text: label }), h('dd', { text: value })]),
  );
}

/** An image preview from an object URL with a required alt text. */
export function imagePreview(url: string, alt: string, caption?: string): HTMLElement {
  return h(
    'figure',
    { class: 'preview' },
    h('div', { class: 'preview__frame' }, h('img', { attrs: { src: url, alt, decoding: 'async' } })),
    caption ? h('figcaption', { class: 'preview__caption', text: caption }) : null,
  );
}
