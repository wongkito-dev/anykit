/**
 * Tiny, safe DOM builder. Text is always set via textContent and attributes
 * via setAttribute, so user-controlled strings (like file names) can never be
 * interpreted as HTML. Inline event-handler and style attributes are refused.
 */

export type Child = Node | string | number | null | undefined | false;

type EventHandlers = {
  [K in keyof HTMLElementEventMap]?: (event: HTMLElementEventMap[K]) => void;
};

export interface ElementProps {
  class?: string;
  text?: string;
  attrs?: Record<string, string | number | boolean | null | undefined>;
  on?: EventHandlers;
}

function setAttributes(element: Element, attrs: NonNullable<ElementProps['attrs']>): void {
  for (const [name, value] of Object.entries(attrs)) {
    const lower = name.toLowerCase();
    if (lower.startsWith('on') || lower === 'style' || lower === 'srcdoc') {
      throw new Error(`Refusing to set unsafe attribute "${name}".`);
    }
    if (value === false || value === null || value === undefined) continue;
    element.setAttribute(name, value === true ? '' : String(value));
  }
}

export function appendChildren(parent: Node, children: readonly Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    parent.appendChild(typeof child === 'object' ? child : document.createTextNode(String(child)));
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  props: ElementProps = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (props.class) element.className = props.class;
  if (props.attrs) setAttributes(element, props.attrs);
  if (props.text !== undefined) element.textContent = props.text;
  if (props.on) {
    for (const [type, handler] of Object.entries(props.on)) {
      if (handler) element.addEventListener(type, handler as EventListener);
    }
  }
  appendChildren(element, children);
  return element;
}

let idCounter = 0;
/** Unique ids for label/aria wiring. */
export function uid(prefix = 'ak'): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function clear(element: Element): void {
  element.replaceChildren();
}

/** Builds a hash link, e.g. link('#/pdf', 'PDF tools'). */
export function link(href: string, text: string, className?: string): HTMLAnchorElement {
  return h('a', { class: className, attrs: { href }, text });
}
