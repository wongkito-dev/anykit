import type { View } from '../../types';
import { createToolShell, panel } from '../../components/ToolShell';
import { createDropzone } from '../../components/FileDropzone';
import { createProgress } from '../../components/ProgressBar';
import { button } from '../../components/Button';
import { alertBox, notify } from '../../components/Notification';
import { h } from '../../utils/dom';
import { LIMITS } from '../../utils/file-validation';
import { formatBytes } from '../../utils/file-size';
import { downloadBlob, toBlob } from '../../utils/download';
import { friendlyError } from '../../utils/errors';
import { getPageCount } from '../../tools/pdf/split';
import { mergePdfs } from '../../tools/pdf/merge';
import { PDF_MIME } from '../../tools/pdf/common';
import { acceptFiles, readFileBytes, resultCard } from '../shared';

interface Item {
  id: number;
  file: File;
  pages: number;
}

const view: View = {
  title: 'Merge PDF',
  mount(container, scope) {
    const shell = createToolShell({
      sectionLabel: 'PDF tools',
      sectionHref: '#/pdf',
      title: 'Merge PDF',
      description: 'Combine multiple PDF documents into a single PDF. Arrange them in any order before merging.',
    });
    container.append(shell.root);

    let items: Item[] = [];
    let nextId = 1;
    let busy = false;
    const list = h('ol', { class: 'file-list' });
    const summary = h('p', { class: 'muted', attrs: { 'aria-live': 'polite' } });
    const resultArea = h('div');
    const progress = createProgress();
    const mergeButton = button('Merge PDFs', { variant: 'primary', onClick: () => void merge() });
    const clearButton = button('Remove all', { variant: 'surface', onClick: () => setItems([]) });

    const dropzone = createDropzone({
      accept: ['pdf'],
      multiple: true,
      title: 'Drop PDF files here',
      hint: `Add two or more PDFs (up to ${LIMITS.maxFiles} files, ${formatBytes(LIMITS.pdfMaxBytes)} each).`,
      onFiles: (files) => void addFiles(files),
    });

    const listPanel = panel('Files to merge', summary, list, h('div', { class: 'actions' }, mergeButton, clearButton));
    shell.body.append(dropzone.el, progress.el, listPanel, resultArea);

    function clearResult() {
      resultArea.replaceChildren();
    }
    scope.add(() => {
      items = [];
    });

    function setItems(next: Item[]) {
      items = next;
      clearResult();
      render();
    }

    function move(index: number, delta: number) {
      const target = index + delta;
      if (target < 0 || target >= items.length) return;
      const next = [...items];
      const [moved] = next.splice(index, 1);
      if (!moved) return;
      next.splice(target, 0, moved);
      setItems(next);
      // Keep keyboard focus on the moved item's matching button.
      const selector = delta < 0 ? '[data-action="up"]' : '[data-action="down"]';
      const row = list.children[target];
      (row?.querySelector<HTMLButtonElement>(`${selector}:not([disabled])`) ?? row?.querySelector<HTMLButtonElement>('button'))?.focus();
    }

    function render() {
      const totalPages = items.reduce((sum, item) => sum + item.pages, 0);
      const totalSize = items.reduce((sum, item) => sum + item.file.size, 0);
      summary.textContent = items.length
        ? `${items.length} file(s) · ${totalPages} page(s) · ${formatBytes(totalSize)}. Files are merged from top to bottom.`
        : 'No files added yet.';
      list.replaceChildren(
        ...items.map((item, index) => {
          const up = button('↑', { small: true, variant: 'surface', disabled: busy || index === 0, ariaLabel: `Move ${item.file.name} up`, onClick: () => move(index, -1) });
          const down = button('↓', { small: true, variant: 'surface', disabled: busy || index === items.length - 1, ariaLabel: `Move ${item.file.name} down`, onClick: () => move(index, 1) });
          up.dataset.action = 'up';
          down.dataset.action = 'down';
          return h(
            'li',
            { class: 'file-row' },
            h('span', { class: 'file-row__index', attrs: { 'aria-hidden': 'true' }, text: String(index + 1) }),
            h('span', { class: 'file-row__main' }, h('span', { class: 'file-row__name', text: item.file.name }), h('span', { class: 'file-row__meta', text: `${formatBytes(item.file.size)} · ${item.pages} page(s)` })),
            h(
              'span',
              { class: 'file-row__actions' },
              up,
              down,
              button('Remove', { small: true, variant: 'danger', disabled: busy, ariaLabel: `Remove ${item.file.name}`, onClick: () => setItems(items.filter((other) => other.id !== item.id)) }),
            ),
          );
        }),
      );
      listPanel.hidden = items.length === 0;
      mergeButton.disabled = busy || items.length < 2;
      clearButton.disabled = busy;
      mergeButton.textContent = items.length < 2 ? 'Add at least 2 PDFs' : `Merge ${items.length} PDFs`;
    }

    async function addFiles(files: File[]) {
      const accepted = await acceptFiles(files, { accept: ['pdf'], maxBytes: LIMITS.pdfMaxBytes }, LIMITS.maxFiles - items.length);
      if (accepted.length === 0 || scope.isDisposed) return;
      dropzone.setDisabled(true);
      progress.indeterminate('Checking files…');
      const added: Item[] = [];
      for (const { file } of accepted) {
        try {
          const pages = await getPageCount(await readFileBytes(file));
          added.push({ id: nextId++, file, pages });
        } catch (error) {
          notify(`"${file.name}" was not added. ${friendlyError(error)}`, 'error');
        }
        if (scope.isDisposed) return;
      }
      progress.hide();
      dropzone.setDisabled(false);
      setItems([...items, ...added]);
    }

    async function merge() {
      if (items.length < 2 || busy) return;
      busy = true;
      clearResult();
      dropzone.setDisabled(true);
      render();
      try {
        const sources = [];
        for (const item of items) sources.push({ name: item.file.name, bytes: await readFileBytes(item.file) });
        const bytes = await mergePdfs(sources, { onProgress: (done, total) => progress.update(done, total, `Merging file ${done} of ${total}…`) });
        if (scope.isDisposed) return;
        const blob = toBlob(bytes, PDF_MIME);
        const totalPages = items.reduce((sum, item) => sum + item.pages, 0);
        resultArea.replaceChildren(
          resultCard({
            title: 'Merged PDF ready',
            rows: [
              ['Files merged', String(items.length)],
              ['Pages', String(totalPages)],
              ['Result size', formatBytes(blob.size)],
            ],
            downloadLabel: 'Download merged PDF',
            onDownload: () => downloadBlob(blob, 'anykit-merged.pdf'),
          }),
        );
        notify('Your PDFs were merged.', 'success');
      } catch (error) {
        resultArea.replaceChildren(alertBox('error', 'Merge failed.', friendlyError(error)));
      } finally {
        busy = false;
        progress.hide();
        dropzone.setDisabled(false);
        if (!scope.isDisposed) render();
      }
    }

    render();
  },
};

export default view;
