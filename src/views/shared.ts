import { notify } from '../components/Notification';
import { fileInfoPanel, type InfoRow } from '../components/FilePreview';
import { button } from '../components/Button';
import { h, uid } from '../utils/dom';
import { LIMITS, validateFile, type FileKind, type ValidationRules } from '../utils/file-validation';

export interface AcceptedFile {
  file: File;
  kind: FileKind;
}

/**
 * Validates dropped/selected files. Rejected files are reported to the user
 * by name and reason; accepted ones are returned.
 */
export async function acceptFiles(files: readonly File[], rules: ValidationRules, room: number = LIMITS.maxFiles): Promise<AcceptedFile[]> {
  const accepted: AcceptedFile[] = [];
  if (files.length > room) {
    notify(`Only ${Math.max(0, room)} more file(s) can be added at once (limit ${LIMITS.maxFiles}).`, 'warning');
  }
  for (const file of files.slice(0, Math.max(0, room))) {
    const result = await validateFile(file, rules);
    if (!result.ok) {
      notify(`"${file.name}" was not added. ${result.reason}`, 'error');
      continue;
    }
    if (result.warning) notify(`"${file.name}": ${result.warning}`, 'warning');
    accepted.push({ file, kind: result.kind });
  }
  return accepted;
}

export async function readFileBytes(file: Blob): Promise<Uint8Array> {
  return new Uint8Array(await file.arrayBuffer());
}

export interface ResultCardOptions {
  title: string;
  rows: readonly InfoRow[];
  downloadLabel: string;
  onDownload: () => void;
  notice?: HTMLElement | null;
  secondary?: HTMLElement[];
}

/** Standard "your result is ready" card with a download button. */
export function resultCard(options: ResultCardOptions): HTMLElement {
  const download = button(options.downloadLabel, { variant: 'accent', onClick: options.onDownload });
  const card = h(
    'section',
    { class: 'card card--primary result', attrs: { 'aria-live': 'polite' } },
    h('h2', { class: 'panel__title', text: options.title }),
    options.notice ?? null,
    fileInfoPanel(options.rows),
    h('div', { class: 'actions' }, download, ...(options.secondary ?? [])),
  );
  return card;
}

export interface RadioOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

/** An accessible radio group rendered as selectable cards. */
export function radioGroup<T extends string>(
  legend: string,
  options: readonly RadioOption<T>[],
  initial: T,
  onChange: (value: T) => void,
): { el: HTMLFieldSetElement; set(value: T): void; get(): T } {
  const name = uid('radio');
  let current = initial;
  const inputs = options.map((option) => {
    const input = h('input', { attrs: { type: 'radio', name, value: option.value, checked: option.value === initial } });
    input.addEventListener('change', () => {
      if (input.checked) {
        current = option.value;
        onChange(option.value);
      }
    });
    return { option, input };
  });
  const el = h(
    'fieldset',
    { class: 'choice-group' },
    h('legend', { class: 'field__label', text: legend }),
    h(
      'div',
      { class: 'choice-group__options' },
      ...inputs.map(({ option, input }) =>
        h(
          'label',
          { class: 'choice' },
          input,
          h('span', { class: 'choice__body' }, h('span', { class: 'choice__label', text: option.label }), option.description ? h('span', { class: 'choice__description', text: option.description }) : null),
        ),
      ),
    ),
  );
  return {
    el,
    set(value) {
      current = value;
      for (const { option, input } of inputs) input.checked = option.value === value;
    },
    get: () => current,
  };
}

/** Labelled form field wrapper. */
export function field(labelText: string, control: HTMLElement, hint?: string): HTMLElement {
  const id = control.id || uid('field');
  control.id = id;
  const hintEl = hint ? h('p', { class: 'field__hint', attrs: { id: `${id}-hint` }, text: hint }) : null;
  if (hintEl) control.setAttribute('aria-describedby', hintEl.id);
  return h('div', { class: 'field' }, h('label', { class: 'field__label', attrs: { for: id }, text: labelText }), control, hintEl);
}
