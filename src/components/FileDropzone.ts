import { h, uid } from '../utils/dom';
import { EXTENSIONS_BY_KIND, MIME_BY_KIND, type FileKind } from '../utils/file-validation';

export interface DropzoneOptions {
  accept: readonly FileKind[];
  multiple?: boolean;
  title: string;
  hint: string;
  onFiles: (files: File[]) => void;
}

export interface DropzoneHandle {
  el: HTMLElement;
  setDisabled(disabled: boolean): void;
  open(): void;
}

function acceptAttribute(kinds: readonly FileKind[]): string {
  const values = new Set<string>();
  for (const kind of kinds) {
    values.add(MIME_BY_KIND[kind]);
    for (const ext of EXTENSIONS_BY_KIND[kind]) values.add(`.${ext}`);
  }
  return [...values].join(',');
}

/**
 * Accessible drag-and-drop area. It is a <label> for a real file input, so it
 * works with mouse, keyboard (Tab + Enter/Space), touch and screen readers.
 */
export function createDropzone(options: DropzoneOptions): DropzoneHandle {
  const inputId = uid('file');
  const hintId = uid('hint');
  const input = h('input', {
    class: 'visually-hidden',
    attrs: {
      id: inputId,
      type: 'file',
      accept: acceptAttribute(options.accept),
      multiple: options.multiple ?? false,
      'aria-describedby': hintId,
    },
  });

  const zone = h(
    'label',
    { class: 'dropzone', attrs: { for: inputId } },
    h('span', { class: 'dropzone__badge', attrs: { 'aria-hidden': 'true' }, text: '+' }),
    h('span', { class: 'dropzone__title', text: options.title }),
    h('span', { class: 'dropzone__hint', attrs: { id: hintId }, text: options.hint }),
    h('span', { class: 'button button--secondary button--small dropzone__button', attrs: { 'aria-hidden': 'true' }, text: options.multiple ? 'Choose files' : 'Choose file' }),
  );
  const wrapper = h('div', { class: 'dropzone-wrap' }, input, zone);

  const emit = (list: FileList | null | undefined) => {
    if (!list || list.length === 0 || input.disabled) return;
    const files = Array.from(list);
    options.onFiles(options.multiple ? files : files.slice(0, 1));
  };

  input.addEventListener('change', () => {
    emit(input.files);
    input.value = ''; // allow selecting the same file again
  });

  let depth = 0;
  zone.addEventListener('dragenter', (event) => {
    event.preventDefault();
    depth++;
    zone.classList.add('is-dragging');
  });
  zone.addEventListener('dragover', (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = input.disabled ? 'none' : 'copy';
  });
  zone.addEventListener('dragleave', () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) zone.classList.remove('is-dragging');
  });
  zone.addEventListener('drop', (event) => {
    event.preventDefault();
    depth = 0;
    zone.classList.remove('is-dragging');
    emit(event.dataTransfer?.files);
  });

  return {
    el: wrapper,
    setDisabled(disabled) {
      input.disabled = disabled;
      zone.classList.toggle('is-disabled', disabled);
    },
    open() {
      input.click();
    },
  };
}
