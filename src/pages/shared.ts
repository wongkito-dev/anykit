import type { ToolInfo } from '../tool-registry';
import { h } from '../utils/dom';

export function toolCard(tool: ToolInfo): HTMLElement {
  return h(
    'a',
    { class: `card card--link tool-card tool-card--${tool.section}`, attrs: { href: `#${tool.path}` } },
    h('span', { class: 'tool-card__tag', text: tool.section === 'pdf' ? 'PDF' : 'IMG' }),
    h('h3', { class: 'tool-card__title', text: tool.title }),
    h('p', { class: 'tool-card__summary', text: tool.summary }),
    h('span', { class: 'tool-card__formats', text: tool.formats }),
    h('span', { class: 'tool-card__cta', attrs: { 'aria-hidden': 'true' }, text: 'Open tool →' }),
  );
}

export function toolGrid(tools: readonly ToolInfo[]): HTMLElement {
  return h('ul', { class: 'grid tool-grid' }, ...tools.map((tool) => h('li', {}, toolCard(tool))));
}

export function pageHeader(eyebrow: string, title: string, lead: string): HTMLElement {
  return h(
    'header',
    { class: 'page-header' },
    h('p', { class: 'eyebrow', text: eyebrow }),
    h('h1', { attrs: { tabindex: -1 }, text: title }),
    h('p', { class: 'lead', text: lead }),
  );
}
