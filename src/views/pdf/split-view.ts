import type { PDFDocumentProxy } from 'pdfjs-dist';
import type { View } from '../../types';
import { createToolShell, panel } from '../../components/ToolShell';
import { createDropzone } from '../../components/FileDropzone';
import { createProgress } from '../../components/ProgressBar';
import { button } from '../../components/Button';
import { alertBox, notify } from '../../components/Notification';
import { fileInfoPanel } from '../../components/FilePreview';
import { h, uid } from '../../utils/dom';
import { LIMITS } from '../../utils/file-validation';
import { formatBytes } from '../../utils/file-size';
import { downloadBlob, outputFilename, stripExtension, sanitizeFilename, toBlob } from '../../utils/download';
import { friendlyError } from '../../utils/errors';
import { PageRangeError, formatPageRanges, parsePageRanges } from '../../utils/page-range';
import { createZip } from '../../utils/zip';
import { closePdf, openPdfForRendering } from '../../utils/pdf-loader';
import { extractPages, getPageCount, splitIntoSinglePages } from '../../tools/pdf/split';
import { PDF_MIME } from '../../tools/pdf/common';
import { acceptFiles, radioGroup, readFileBytes, resultCard } from '../shared';
import { createThumbnailRenderer } from './thumbnails';

type SplitMode = 'single' | 'separate';

const view: View = {
  title: 'Split PDF',
  mount(container, scope) {
    const shell = createToolShell({
      sectionLabel: 'PDF tools',
      sectionHref: '#/pdf',
      title: 'Split PDF',
      description: 'Extract selected pages into a new PDF, or save each page as its own PDF. Click pages or type ranges like 1-3, 7, 9-12.',
    });
    container.append(shell.root);

    const workspace = h('div', { class: 'stack' });
    const dropzone = createDropzone({
      accept: ['pdf'],
      title: 'Drop a PDF file here',
      hint: `One PDF, up to ${formatBytes(LIMITS.pdfMaxBytes)}.`,
      onFiles: (files) => void load(files),
    });
    shell.body.append(dropzone.el, workspace);

    let pdfDoc: PDFDocumentProxy | null = null;
    scope.add(() => void closePdf(pdfDoc));

    async function load(files: File[]) {
      const [accepted] = await acceptFiles(files, { accept: ['pdf'], maxBytes: LIMITS.pdfMaxBytes }, 1);
      if (!accepted || scope.isDisposed) return;
      const { file } = accepted;
      workspace.replaceChildren(h('p', { class: 'loading', attrs: { role: 'status' }, text: 'Reading PDF…' }));
      try {
        const bytes = await readFileBytes(file);
        const pageCount = await getPageCount(bytes);
        await closePdf(pdfDoc);
        pdfDoc = await openPdfForRendering(bytes);
        if (scope.isDisposed) return;
        dropzone.el.hidden = true;
        buildWorkspace(file, bytes, pageCount, pdfDoc);
      } catch (error) {
        workspace.replaceChildren(alertBox('error', 'This PDF could not be opened.', friendlyError(error)));
      }
    }

    function buildWorkspace(file: File, bytes: Uint8Array, pageCount: number, doc: PDFDocumentProxy) {
      const selected = new Set<number>();
      let mode: SplitMode = 'single';
      let busy = false;
      const progress = createProgress();
      const resultArea = h('div');
      const thumbs = createThumbnailRenderer(doc, scope);

      const rangeId = uid('range');
      const rangeError = h('p', { class: 'field__error', attrs: { id: `${rangeId}-error`, 'aria-live': 'polite' } });
      const rangeInput = h('input', {
        class: 'input',
        attrs: { id: rangeId, type: 'text', inputmode: 'text', autocomplete: 'off', spellcheck: 'false', placeholder: 'e.g. 1-3, 7, 9-12', 'aria-describedby': `${rangeId}-hint ${rangeId}-error` },
      });
      const selectionInfo = h('p', { class: 'muted', attrs: { 'aria-live': 'polite' } });
      const pageButtons: HTMLButtonElement[] = [];

      const actionButton = button('Extract pages', { variant: 'primary', onClick: () => void run(mode, [...selected].sort((a, b) => a - b)) });
      const splitAllButton = button('Split every page into separate PDFs', { variant: 'secondary', onClick: () => void run('separate', Array.from({ length: pageCount }, (_, i) => i + 1)) });

      function sync(fromInput = false) {
        pageButtons.forEach((btn, index) => btn.setAttribute('aria-pressed', String(selected.has(index + 1))));
        if (!fromInput) {
          rangeInput.value = formatPageRanges([...selected]);
          rangeError.textContent = '';
          rangeInput.removeAttribute('aria-invalid');
        }
        selectionInfo.textContent = selected.size ? `${selected.size} of ${pageCount} page(s) selected.` : 'No pages selected.';
        actionButton.disabled = busy || selected.size === 0;
        splitAllButton.disabled = busy;
        const count = selected.size === 1 ? '1 page' : `${selected.size} pages`;
        actionButton.textContent = mode === 'single' ? `Extract ${count} into one PDF` : `Save ${count} as separate PDFs`;
      }

      /** Any change to the selection or mode invalidates a previous result. */
      function changed(fromInput = false) {
        resultArea.replaceChildren();
        sync(fromInput);
      }

      rangeInput.addEventListener('input', () => {
        try {
          const pages = parsePageRanges(rangeInput.value, pageCount);
          selected.clear();
          pages.forEach((page) => selected.add(page));
          rangeError.textContent = '';
          rangeInput.removeAttribute('aria-invalid');
        } catch (error) {
          rangeError.textContent = error instanceof PageRangeError ? error.message : 'Invalid page selection.';
          rangeInput.setAttribute('aria-invalid', 'true');
          selected.clear();
        }
        changed(true);
      });

      const grid = h('ul', { class: 'page-grid', attrs: { 'aria-label': 'Pages' } });
      for (let page = 1; page <= pageCount; page++) {
        const canvas = h('canvas', { class: 'page-thumb__canvas', attrs: { 'aria-hidden': 'true' } });
        const btn = h(
          'button',
          { class: 'page-thumb', attrs: { type: 'button', 'aria-pressed': 'false', 'aria-label': `Page ${page}` } },
          canvas,
          h('span', { class: 'page-thumb__label', attrs: { 'aria-hidden': 'true' }, text: String(page) }),
          h('span', { class: 'page-thumb__check', attrs: { 'aria-hidden': 'true' }, text: '✓' }),
        );
        btn.addEventListener('click', () => {
          if (selected.has(page)) selected.delete(page);
          else selected.add(page);
          changed();
        });
        pageButtons.push(btn);
        grid.append(h('li', {}, btn));
        thumbs.observe(canvas, page);
      }

      const modeGroup = radioGroup<SplitMode>(
        'Output',
        [
          { value: 'single', label: 'One PDF', description: 'All selected pages in a single new PDF.' },
          { value: 'separate', label: 'Separate PDFs', description: 'Each selected page as its own PDF (downloaded as a ZIP).' },
        ],
        'single',
        (value) => {
          mode = value;
          changed();
        },
      );

      async function run(runMode: SplitMode, pages: number[]) {
        if (busy || pages.length === 0) return;
        busy = true;
        resultArea.replaceChildren();
        sync(true);
        try {
          const base = stripExtension(file.name);
          if (runMode === 'single' || pages.length === 1) {
            progress.indeterminate('Extracting pages…');
            const blob = toBlob(await extractPages(bytes, pages), PDF_MIME);
            const name = outputFilename(file.name, pages.length === 1 ? `-page-${pages[0]}` : '-extracted', 'pdf');
            if (scope.isDisposed) return;
            resultArea.replaceChildren(
              resultCard({
                title: 'Your PDF is ready',
                rows: [['Pages', `${pages.length} (${formatPageRanges(pages)})`], ['File name', name], ['Result size', formatBytes(blob.size)]],
                downloadLabel: 'Download PDF',
                onDownload: () => downloadBlob(blob, name),
              }),
            );
          } else {
            const parts = await splitIntoSinglePages(bytes, pages, { onProgress: (done, total) => progress.update(done, total, `Creating page ${done} of ${total}…`) });
            progress.indeterminate('Packing ZIP…');
            const zip = createZip(parts.map((part) => ({ name: sanitizeFilename(`${base}-page-${part.page}.pdf`), data: part.bytes })));
            const blob = toBlob(zip, 'application/zip');
            const name = outputFilename(file.name, '-pages', 'zip');
            if (scope.isDisposed) return;
            resultArea.replaceChildren(
              resultCard({
                title: `${parts.length} PDFs are ready`,
                rows: [['Files', `${parts.length} single-page PDFs in one ZIP`], ['File name', name], ['ZIP size', formatBytes(blob.size)]],
                downloadLabel: 'Download ZIP',
                onDownload: () => downloadBlob(blob, name),
              }),
            );
          }
          notify('Pages extracted.', 'success');
        } catch (error) {
          resultArea.replaceChildren(alertBox('error', 'Splitting failed.', friendlyError(error)));
        } finally {
          busy = false;
          progress.hide();
          if (!scope.isDisposed) sync(true);
        }
      }

      const changeFile = button('Choose another PDF', {
        variant: 'surface',
        small: true,
        onClick: () => {
          workspace.replaceChildren();
          dropzone.el.hidden = false;
          void closePdf(pdfDoc);
          pdfDoc = null;
          dropzone.open();
        },
      });

      workspace.replaceChildren(
        panel('Document', fileInfoPanel([['File', file.name], ['Size', formatBytes(file.size)], ['Pages', String(pageCount)]]), h('div', { class: 'actions' }, changeFile)),
        panel(
          'Select pages',
          h(
            'div',
            { class: 'field' },
            h('label', { class: 'field__label', attrs: { for: rangeId }, text: 'Pages or ranges' }),
            rangeInput,
            h('p', { class: 'field__hint', attrs: { id: `${rangeId}-hint` }, text: `Examples: 1-5 · 2, 4, 6 · 1-3, 7, 9-12 · 8- (page 8 to the end). This document has ${pageCount} pages.` }),
            rangeError,
          ),
          h(
            'div',
            { class: 'actions' },
            button('Select all', { variant: 'surface', small: true, onClick: () => { for (let p = 1; p <= pageCount; p++) selected.add(p); changed(); } }),
            button('Clear selection', { variant: 'surface', small: true, onClick: () => { selected.clear(); changed(); } }),
          ),
          selectionInfo,
          grid,
        ),
        panel('Create output', modeGroup.el, h('div', { class: 'actions' }, actionButton, splitAllButton), progress.el),
        resultArea,
      );
      sync();
    }
  },
};

export default view;
