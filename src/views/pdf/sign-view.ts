import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import type { View } from '../../types';
import { createToolShell, panel } from '../../components/ToolShell';
import { createDropzone } from '../../components/FileDropzone';
import { createSignaturePad } from '../../components/SignaturePad';
import { button } from '../../components/Button';
import { alertBox, notify } from '../../components/Notification';
import { fileInfoPanel } from '../../components/FilePreview';
import { h, uid } from '../../utils/dom';
import { LIMITS } from '../../utils/file-validation';
import { formatBytes } from '../../utils/file-size';
import { downloadBlob, outputFilename, toBlob } from '../../utils/download';
import { friendlyError } from '../../utils/errors';
import { formatPageRanges } from '../../utils/page-range';
import { closePdf, openPdfForRendering, renderPage } from '../../utils/pdf-loader';
import { getPageCount } from '../../tools/pdf/split';
import { clampPlacement, defaultPlacement, signPdf, type Placement, type PdfRect, type SignaturePlacement } from '../../tools/pdf/sign';
import { PDF_MIME } from '../../tools/pdf/common';
import { acceptFiles, radioGroup, readFileBytes, resultCard } from '../shared';

interface Signature {
  blob: Blob;
  url: string;
  width: number;
  height: number;
  type: 'png' | 'jpeg';
}

const INK_COLORS = [
  { value: '#1f1f1f', label: 'Black' },
  { value: '#1b3fa8', label: 'Blue' },
] as const;

const view: View = {
  title: 'Sign PDF',
  mount(container, scope) {
    const shell = createToolShell({
      sectionLabel: 'PDF tools',
      sectionHref: '#/pdf',
      title: 'Sign PDF',
      description: 'Draw or upload your signature, place it on one or more pages, resize it, and download the signed PDF.',
    });
    container.append(shell.root);

    const workspace = h('div', { class: 'stack' });
    const dropzone = createDropzone({
      accept: ['pdf'],
      title: 'Drop the PDF to sign here',
      hint: `One PDF, up to ${formatBytes(LIMITS.pdfMaxBytes)}.`,
      onFiles: (files) => void load(files),
    });
    shell.body.append(
      alertBox('info', 'Visual signature only.', 'This adds an image of your signature to the PDF (a visual electronic signature). It is not a certificate-based cryptographic digital signature and does not verify the signer\'s identity.'),
      dropzone.el,
      workspace,
    );

    let pdfDoc: PDFDocumentProxy | null = null;
    scope.add(() => void closePdf(pdfDoc));

    async function load(files: File[]) {
      const [accepted] = await acceptFiles(files, { accept: ['pdf'], maxBytes: LIMITS.pdfMaxBytes }, 1);
      if (!accepted || scope.isDisposed) return;
      workspace.replaceChildren(h('p', { class: 'loading', attrs: { role: 'status' }, text: 'Opening PDF…' }));
      try {
        const bytes = await readFileBytes(accepted.file);
        const pageCount = await getPageCount(bytes);
        pdfDoc = await openPdfForRendering(bytes);
        if (scope.isDisposed) return;
        dropzone.el.hidden = true;
        buildWorkspace(accepted.file, bytes, pageCount, pdfDoc);
      } catch (error) {
        workspace.replaceChildren(alertBox('error', 'This PDF could not be opened.', friendlyError(error)));
      }
    }

    function buildWorkspace(file: File, bytes: Uint8Array, pageCount: number, doc: PDFDocumentProxy) {
      let signature: Signature | null = null;
      let currentPage = 1;
      let pageSize = { width: 1, height: 1 };
      let renderTask: RenderTask | null = null;
      let renderToken = 0;
      let busy = false;
      const placements = new Map<number, Placement>(); // key: 1-based page number
      const resultArea = h('div');

      const aspect = () => (signature ? signature.width / signature.height : 3);

      /* ---------- Signature source ---------- */
      const pad = createSignaturePad(() => scheduleExport());
      scope.add(() => pad.destroy());

      function setSignature(next: Signature | null) {
        if (signature) scope.revoke(signature.url);
        signature = next;
        resultArea.replaceChildren();
        updateOverlay();
        updateControls();
      }

      // The drawing is exported shortly after each stroke. `exporting` tracks a
      // pending or running export so signing always uses the latest drawing.
      let exportTimer = 0;
      let exporting: Promise<void> | null = null;

      function exportNow(): Promise<void> {
        window.clearTimeout(exportTimer);
        exportTimer = 0;
        const run: Promise<void> = pad.exportTrimmed().then((trimmed) => {
          if (scope.isDisposed) return;
          setSignature(trimmed ? { ...trimmed, url: scope.objectUrl(trimmed.blob), type: 'png' } : null);
        });
        const tracked = run.finally(() => {
          if (exporting === tracked) exporting = null;
        });
        exporting = tracked;
        return tracked;
      }

      function scheduleExport() {
        window.clearTimeout(exportTimer);
        exportTimer = window.setTimeout(() => void exportNow(), 120);
      }

      /** Finishes any pending export of the drawn signature. */
      async function flushExport(): Promise<void> {
        if (exportTimer) await exportNow();
        else if (exporting) await exporting;
      }
      scope.add(() => window.clearTimeout(exportTimer));

      const colorGroup = radioGroup('Ink colour', INK_COLORS.map((c) => ({ value: c.value, label: c.label })), INK_COLORS[0].value, (value) => pad.setColor(value));
      colorGroup.el.classList.add('choice-group--inline');
      const widthId = uid('pen');
      const widthInput = h('input', { class: 'range', attrs: { id: widthId, type: 'range', min: 1, max: 8, step: 0.5, value: 3 } });
      widthInput.addEventListener('input', () => pad.setPenWidth(Number(widthInput.value)));

      const drawPanel = h(
        'div',
        { class: 'stack' },
        pad.el,
        h(
          'div',
          { class: 'controls-row' },
          colorGroup.el,
          h('div', { class: 'field field--compact' }, h('label', { class: 'field__label', attrs: { for: widthId }, text: 'Pen thickness' }), widthInput),
        ),
        h('div', { class: 'actions' }, button('Undo', { variant: 'surface', small: true, onClick: () => pad.undo() }), button('Clear', { variant: 'surface', small: true, onClick: () => pad.clear() })),
      );

      const uploadPreview = h('div');
      const uploadZone = createDropzone({
        accept: ['png', 'jpeg'],
        title: 'Drop a signature image',
        hint: 'PNG with a transparent background works best. JPG is also accepted.',
        onFiles: (files) => void useUploadedSignature(files),
      });
      const uploadPanel = h('div', { class: 'stack', attrs: { hidden: true } }, uploadZone.el, uploadPreview);

      async function useUploadedSignature(files: File[]) {
        const [accepted] = await acceptFiles(files, { accept: ['png', 'jpeg'], maxBytes: 10 * 1024 * 1024 }, 1);
        if (!accepted) return;
        try {
          const bitmap = await createImageBitmap(accepted.file);
          const { width, height } = bitmap;
          bitmap.close();
          if (scope.isDisposed) return;
          const blob = accepted.file.slice(0, accepted.file.size, accepted.file.type);
          const sig: Signature = { blob, url: scope.objectUrl(blob), width, height, type: accepted.kind === 'png' ? 'png' : 'jpeg' };
          setSignature(sig);
          uploadPreview.replaceChildren(h('img', { class: 'signature-upload-preview', attrs: { src: sig.url, alt: 'Uploaded signature' } }));
        } catch {
          notify('The signature image could not be read.', 'error');
        }
      }

      const sourceGroup = radioGroup<'draw' | 'upload'>(
        'Signature source',
        [
          { value: 'draw', label: 'Draw', description: 'Mouse, pen or finger' },
          { value: 'upload', label: 'Upload image', description: 'PNG or JPG' },
        ],
        'draw',
        (value) => {
          drawPanel.hidden = value !== 'draw';
          uploadPanel.hidden = value !== 'upload';
          uploadPreview.replaceChildren();
          if (value === 'draw') scheduleExport();
          else setSignature(null);
        },
      );
      sourceGroup.el.classList.add('choice-group--inline');

      /* ---------- Page preview & placement ---------- */
      const canvas = h('canvas', { class: 'sign-stage__canvas', attrs: { 'aria-hidden': 'true' } });
      const sigImage = h('img', { class: 'sig-overlay__image', attrs: { alt: '', draggable: 'false' } });
      const handle = h('span', { class: 'sig-overlay__handle', attrs: { 'aria-hidden': 'true' } });
      const overlay = h(
        'div',
        {
          class: 'sig-overlay',
          attrs: { tabindex: 0, role: 'group', 'aria-roledescription': 'movable signature', hidden: true },
        },
        sigImage,
        handle,
      );
      const stage = h('div', { class: 'sign-stage' }, canvas, overlay);
      const stageWrap = h('div', { class: 'sign-stage-wrap' }, stage);

      const pageSelect = h('select', { class: 'select', attrs: { 'aria-label': 'Page' } }, ...Array.from({ length: pageCount }, (_, i) => h('option', { attrs: { value: i + 1 }, text: `Page ${i + 1} of ${pageCount}` })));
      pageSelect.addEventListener('change', () => void showPage(Number(pageSelect.value)));
      const prevButton = button('← Previous', { variant: 'surface', small: true, onClick: () => void showPage(currentPage - 1) });
      const nextButton = button('Next →', { variant: 'surface', small: true, onClick: () => void showPage(currentPage + 1) });
      const toggleButton = button('Place signature on this page', { variant: 'secondary', small: true, onClick: () => togglePlacement() });
      const allButton = button('Place on all pages', { variant: 'surface', small: true, onClick: () => placeOnAll() });
      const placedInfo = h('p', { class: 'muted', attrs: { 'aria-live': 'polite' } });
      const signButton = button('Sign and create PDF', { variant: 'primary', onClick: () => void sign() });

      function box(placement: Placement) {
        return clampPlacement(placement, pageSize.width, pageSize.height, aspect());
      }

      function updateOverlay() {
        const placement = placements.get(currentPage);
        overlay.hidden = !placement || !signature;
        if (!placement || !signature) return;
        const b = box(placement);
        placements.set(currentPage, b);
        overlay.style.left = `${b.fx * 100}%`;
        overlay.style.top = `${b.fy * 100}%`;
        overlay.style.width = `${b.fw * 100}%`;
        overlay.style.height = `${b.fh * 100}%`;
        if (sigImage.getAttribute('src') !== signature.url) sigImage.src = signature.url;
        overlay.setAttribute('aria-label', `Signature on page ${currentPage}. Drag to move, drag the corner to resize. Keyboard: arrow keys move, plus and minus resize, Delete removes.`);
      }

      function updateControls() {
        const placed = placements.has(currentPage);
        prevButton.disabled = currentPage <= 1;
        nextButton.disabled = currentPage >= pageCount;
        toggleButton.textContent = placed ? 'Remove from this page' : 'Place signature on this page';
        toggleButton.disabled = !signature || busy;
        allButton.disabled = !signature || busy;
        const pages = [...placements.keys()];
        placedInfo.textContent = !signature
          ? 'Draw or upload a signature first.'
          : pages.length
            ? `Signature placed on page(s): ${formatPageRanges(pages)}.`
            : 'Signature not placed yet. Use "Place signature on this page".';
        signButton.disabled = !signature || pages.length === 0 || busy;
      }

      function placementsChanged() {
        resultArea.replaceChildren();
        updateOverlay();
        updateControls();
      }

      function togglePlacement() {
        if (placements.has(currentPage)) placements.delete(currentPage);
        else placements.set(currentPage, defaultPlacement(pageSize.width, pageSize.height, aspect()));
        placementsChanged();
        if (!overlay.hidden) overlay.focus();
      }

      function placeOnAll() {
        const source = placements.get(currentPage) ?? defaultPlacement(pageSize.width, pageSize.height, aspect());
        for (let page = 1; page <= pageCount; page++) placements.set(page, { fx: source.fx, fy: source.fy, fw: source.fw });
        placementsChanged();
        notify(`Signature placed on all ${pageCount} page(s).`, 'success');
      }

      async function showPage(page: number) {
        currentPage = Math.min(pageCount, Math.max(1, page));
        pageSelect.value = String(currentPage);
        const token = ++renderToken;
        try {
          const pdfPage = await doc.getPage(currentPage);
          // A newer navigation/resize started while this page was loading.
          if (token !== renderToken || scope.isDisposed) return;
          renderTask?.cancel();
          const base = pdfPage.getViewport({ scale: 1 });
          pageSize = { width: base.width, height: base.height };
          const cssWidth = Math.max(200, Math.min(stageWrap.clientWidth || 800, 900));
          const scale = cssWidth / base.width;
          stage.style.width = `${cssWidth}px`;
          stage.style.aspectRatio = `${base.width} / ${base.height}`;
          const rendering = renderPage(pdfPage, scale * Math.min(2, window.devicePixelRatio || 1), canvas);
          renderTask = rendering.task;
          updateOverlay();
          updateControls();
          await rendering.done;
        } catch (error) {
          if (error instanceof Error && error.name === 'RenderingCancelledException') return;
          notify(`Page ${currentPage} could not be displayed. ${friendlyError(error)}`, 'error');
        }
      }

      // Pointer interaction: drag the overlay to move it, drag the corner to resize.
      let drag: { x: number; y: number; start: Placement; resize: boolean; rect: DOMRect } | null = null;
      overlay.addEventListener('pointerdown', (event) => {
        const placement = placements.get(currentPage);
        if (!placement || event.button !== 0) return;
        event.preventDefault();
        overlay.setPointerCapture(event.pointerId);
        overlay.focus();
        drag = { x: event.clientX, y: event.clientY, start: { ...placement }, resize: event.target === handle, rect: stage.getBoundingClientRect() };
        overlay.classList.add('is-active');
      });
      overlay.addEventListener('pointermove', (event) => {
        if (!drag) return;
        const dx = (event.clientX - drag.x) / drag.rect.width;
        const dy = (event.clientY - drag.y) / drag.rect.height;
        const next = drag.resize ? { ...drag.start, fw: drag.start.fw + dx } : { ...drag.start, fx: drag.start.fx + dx, fy: drag.start.fy + dy };
        placements.set(currentPage, next);
        updateOverlay();
      });
      const endDrag = () => {
        if (!drag) return;
        drag = null;
        overlay.classList.remove('is-active');
        placementsChanged();
      };
      overlay.addEventListener('pointerup', endDrag);
      overlay.addEventListener('pointercancel', endDrag);

      overlay.addEventListener('keydown', (event) => {
        const placement = placements.get(currentPage);
        if (!placement) return;
        const step = event.shiftKey ? 0.05 : 0.01;
        const next = { ...placement };
        switch (event.key) {
          case 'ArrowLeft': next.fx -= step; break;
          case 'ArrowRight': next.fx += step; break;
          case 'ArrowUp': next.fy -= step; break;
          case 'ArrowDown': next.fy += step; break;
          case '+': case '=': next.fw += step * 2; break;
          case '-': case '_': next.fw -= step * 2; break;
          case 'Delete': case 'Backspace':
            event.preventDefault();
            placements.delete(currentPage);
            placementsChanged();
            toggleButton.focus();
            return;
          default: return;
        }
        event.preventDefault();
        placements.set(currentPage, next);
        placementsChanged();
      });

      // Re-render the page when the available width changes (rotation, resize).
      let lastWidth = 0;
      let resizeTimer = 0;
      const resizeObserver = new ResizeObserver(() => {
        const width = stageWrap.clientWidth;
        if (Math.abs(width - lastWidth) < 8) return;
        lastWidth = width;
        window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => void showPage(currentPage), 150);
      });
      resizeObserver.observe(stageWrap);
      scope.add(() => {
        resizeObserver.disconnect();
        window.clearTimeout(resizeTimer);
        renderTask?.cancel();
      });

      /* ---------- Signing ---------- */
      async function toPdfRect(pageNumber: number, placement: Placement): Promise<PdfRect> {
        const page = await doc.getPage(pageNumber);
        const viewport = page.getViewport({ scale: 1 });
        const b = clampPlacement(placement, viewport.width, viewport.height, aspect());
        const x0 = b.fx * viewport.width;
        const y0 = b.fy * viewport.height;
        const x1 = x0 + b.fw * viewport.width;
        const y1 = y0 + b.fh * viewport.height;
        // convertToPdfPoint handles page rotation and crop-box offsets.
        const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => viewport.convertToPdfPoint(x ?? 0, y ?? 0) as [number, number]);
        const xs = corners.map((c) => c[0]);
        const ys = corners.map((c) => c[1]);
        return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) };
      }

      async function sign() {
        if (busy) return;
        await flushExport();
        if (!signature || placements.size === 0 || scope.isDisposed) return;
        busy = true;
        updateControls();
        signButton.textContent = 'Signing…';
        try {
          const list: SignaturePlacement[] = [];
          for (const [page, placement] of [...placements.entries()].sort((a, b) => a[0] - b[0])) {
            list.push({ pageIndex: page - 1, rect: await toPdfRect(page, placement) });
          }
          const sigBytes = new Uint8Array(await signature.blob.arrayBuffer());
          const blob = toBlob(await signPdf(bytes, { bytes: sigBytes, type: signature.type }, list), PDF_MIME);
          if (scope.isDisposed) return;
          const name = outputFilename(file.name, '-signed', 'pdf');
          resultArea.replaceChildren(
            resultCard({
              title: 'Signed PDF ready',
              rows: [['Signed pages', formatPageRanges(list.map((p) => p.pageIndex + 1))], ['File name', name], ['Result size', formatBytes(blob.size)]],
              downloadLabel: 'Download signed PDF',
              onDownload: () => downloadBlob(blob, name),
            }),
          );
          resultArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (error) {
          resultArea.replaceChildren(alertBox('error', 'Signing failed.', friendlyError(error)));
        } finally {
          busy = false;
          signButton.textContent = 'Sign and create PDF';
          if (!scope.isDisposed) updateControls();
        }
      }

      const changeFile = button('Choose another PDF', {
        variant: 'surface',
        small: true,
        onClick: () => {
          workspace.replaceChildren();
          resizeObserver.disconnect();
          dropzone.el.hidden = false;
          void closePdf(pdfDoc);
          pdfDoc = null;
          dropzone.open();
        },
      });

      workspace.replaceChildren(
        panel('Document', fileInfoPanel([['File', file.name], ['Size', formatBytes(file.size)], ['Pages', String(pageCount)]]), h('div', { class: 'actions' }, changeFile)),
        h(
          'div',
          { class: 'sign-layout' },
          panel('1. Create your signature', sourceGroup.el, drawPanel, uploadPanel),
          panel(
            '2. Place it on the page',
            h('div', { class: 'controls-row' }, prevButton, pageSelect, nextButton),
            h('div', { class: 'actions' }, toggleButton, allButton),
            placedInfo,
            stageWrap,
          ),
        ),
        panel('3. Save', h('p', { class: 'muted', text: 'The signature is embedded into a new copy of your PDF. The original file is not changed.' }), h('div', { class: 'actions' }, signButton)),
        resultArea,
      );
      updateControls();
      void showPage(1);
    }
  },
};

export default view;
