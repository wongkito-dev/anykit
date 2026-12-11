import { h } from '../utils/dom';

export type NoticeKind = 'info' | 'success' | 'warning' | 'error';

/** Text prefixes make status clear without relying on colour alone. */
const PREFIX: Record<NoticeKind, string> = {
  info: 'Info',
  success: 'Done',
  warning: 'Warning',
  error: 'Error',
};

let region: HTMLElement | null = null;

function getRegion(): HTMLElement {
  if (region && document.body.contains(region)) return region;
  region = h('div', { class: 'toast-region', attrs: { 'aria-live': 'polite', 'aria-atomic': 'false' } });
  document.body.append(region);
  return region;
}

/** Shows a short, dismissible toast notification. */
export function notify(message: string, kind: NoticeKind = 'info'): void {
  const close = h('button', {
    class: 'toast__close',
    attrs: { type: 'button', 'aria-label': 'Dismiss notification' },
    text: '×',
  });
  const toast = h(
    'div',
    { class: `toast toast--${kind}`, attrs: { role: kind === 'error' ? 'alert' : 'status' } },
    h('strong', { class: 'toast__label', text: `${PREFIX[kind]}:` }),
    h('span', { class: 'toast__text', text: message }),
    close,
  );
  const remove = () => toast.remove();
  close.addEventListener('click', remove);
  getRegion().append(toast);
  window.setTimeout(remove, kind === 'error' ? 9000 : 5000);
}

/** An inline message box (for warnings that must stay visible). */
export function alertBox(kind: NoticeKind, title: string, ...lines: string[]): HTMLElement {
  return h(
    'div',
    { class: `alert alert--${kind}`, attrs: { role: kind === 'error' ? 'alert' : 'note' } },
    h('p', { class: 'alert__title' }, h('span', { class: 'alert__tag', text: PREFIX[kind] }), ` ${title}`),
    ...lines.map((line) => h('p', { class: 'alert__text', text: line })),
  );
}
