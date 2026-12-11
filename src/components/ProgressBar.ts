import { h, uid } from '../utils/dom';

export interface ProgressHandle {
  el: HTMLElement;
  update(done: number, total: number, text?: string): void;
  indeterminate(text: string): void;
  hide(): void;
}

export function createProgress(): ProgressHandle {
  const labelId = uid('progress');
  const label = h('span', { class: 'progress__label', attrs: { id: labelId } });
  const bar = h('progress', { class: 'progress__bar', attrs: { 'aria-labelledby': labelId, max: 1 } });
  const el = h('div', { class: 'progress', attrs: { hidden: true } }, label, bar);

  return {
    el,
    update(done, total, text) {
      el.hidden = false;
      bar.max = Math.max(1, total);
      bar.value = Math.min(done, total);
      label.textContent = text ?? `${Math.round((done / Math.max(1, total)) * 100)}%`;
    },
    indeterminate(text) {
      el.hidden = false;
      bar.removeAttribute('value');
      label.textContent = text;
    },
    hide() {
      el.hidden = true;
    },
  };
}
