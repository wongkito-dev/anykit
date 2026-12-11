import { h, link } from '../utils/dom';

export interface ToolShellOptions {
  sectionLabel: string;
  sectionHref: string;
  title: string;
  description: string;
}

/** Common frame for every tool: breadcrumb, heading, description, local badge. */
export function createToolShell(options: ToolShellOptions): { root: HTMLElement; body: HTMLElement } {
  const body = h('div', { class: 'tool__body' });
  const root = h(
    'article',
    { class: 'tool container' },
    h('nav', { class: 'breadcrumb', attrs: { 'aria-label': 'Breadcrumb' } }, link(options.sectionHref, `← ${options.sectionLabel}`)),
    h(
      'header',
      { class: 'tool__header' },
      h('h1', { class: 'tool__title', attrs: { tabindex: -1 }, text: options.title }),
      h('p', { class: 'tool__description', text: options.description }),
      h('p', { class: 'chip chip--primary', text: 'Processed locally · nothing is uploaded' }),
    ),
    body,
  );
  return { root, body };
}

/** A titled card section inside a tool. */
export function panel(title: string, ...children: (Node | null | false)[]): HTMLElement {
  return h('section', { class: 'card panel' }, h('h2', { class: 'panel__title', text: title }), ...children);
}
