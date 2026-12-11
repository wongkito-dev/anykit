import type { View } from '../../types';
import { createToolShell, panel } from '../../components/ToolShell';
import { createDropzone } from '../../components/FileDropzone';
import { createProgress } from '../../components/ProgressBar';
import { button } from '../../components/Button';
import { alertBox, notify } from '../../components/Notification';
import { fileInfoPanel } from '../../components/FilePreview';
import { h, uid } from '../../utils/dom';
import { LIMITS } from '../../utils/file-validation';
import { describeSizeChange, formatBytes } from '../../utils/file-size';
import { downloadBlob, outputFilename, toBlob } from '../../utils/download';
import { friendlyError, isAbortError } from '../../utils/errors';
import { getPageCount } from '../../tools/pdf/split';
import { RASTER_PRESETS, getRasterPreset, optimizePdf, rasterizePdf, type PdfCompressionMode } from '../../tools/pdf/compress';
import { PDF_MIME } from '../../tools/pdf/common';
import { acceptFiles, radioGroup, readFileBytes, resultCard } from '../shared';

const view: View = {
  title: 'Compress PDF',
  mount(container, scope) {
    const shell = createToolShell({
      sectionLabel: 'PDF tools',
      sectionHref: '#/pdf',
      title: 'Compress PDF',
      description: 'Reduce the size of a PDF. Choose a lossless optimisation that keeps everything intact, or a stronger image-based compression.',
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

    let controller: AbortController | null = null;
    scope.add(() => controller?.abort());

    async function load(files: File[]) {
      const [accepted] = await acceptFiles(files, { accept: ['pdf'], maxBytes: LIMITS.pdfMaxBytes }, 1);
      if (!accepted || scope.isDisposed) return;
      workspace.replaceChildren(h('p', { class: 'loading', attrs: { role: 'status' }, text: 'Reading PDF…' }));
      try {
        const pageCount = await getPageCount(await readFileBytes(accepted.file));
        if (scope.isDisposed) return;
        dropzone.el.hidden = true;
        buildWorkspace(accepted.file, pageCount);
      } catch (error) {
        workspace.replaceChildren(alertBox('error', 'This PDF could not be opened.', friendlyError(error)));
      }
    }

    function buildWorkspace(file: File, pageCount: number) {
      let mode: PdfCompressionMode = 'optimize';
      let presetId = 'balanced';
      let busy = false;
      const progress = createProgress();
      const resultArea = h('div');

      const consentId = uid('consent');
      const consent = h('input', { attrs: { id: consentId, type: 'checkbox' } });
      const presetGroup = radioGroup(
        'Compression strength',
        RASTER_PRESETS.map((preset) => ({ value: preset.id, label: preset.label, description: preset.description })),
        'balanced',
        (value) => {
          presetId = value;
          resultArea.replaceChildren();
        },
      );
      const rasterOptions = h(
        'div',
        { class: 'stack', attrs: { hidden: true } },
        alertBox(
          'warning',
          'Image-based compression is lossy.',
          'Every page is converted into an image. Selectable and searchable text, links, form fields, bookmarks and the sharpness of vector graphics will be lost. Your original file is not changed.',
        ),
        presetGroup.el,
        h('label', { class: 'checkbox', attrs: { for: consentId } }, consent, h('span', { text: 'I understand that the compressed PDF will contain page images instead of text.' })),
      );

      const modeGroup = radioGroup<PdfCompressionMode>(
        'Method',
        [
          { value: 'optimize', label: 'Optimise (lossless)', description: 'Rewrites the PDF structure more compactly. Keeps text, links and forms. Savings are usually small.' },
          { value: 'raster', label: 'Strong (image-based, lossy)', description: 'Converts pages to compressed images. Much smaller for scans and image-heavy PDFs.' },
        ],
        'optimize',
        (value) => {
          mode = value;
          rasterOptions.hidden = value !== 'raster';
          resultArea.replaceChildren();
          updateButtons();
        },
      );

      const runButton = button('Compress PDF', { variant: 'primary', onClick: () => void run() });
      const cancelButton = button('Cancel', { variant: 'danger', onClick: () => controller?.abort() });
      cancelButton.hidden = true;
      consent.addEventListener('change', updateButtons);

      function updateButtons() {
        runButton.disabled = busy || (mode === 'raster' && !consent.checked);
        cancelButton.hidden = !busy;
      }

      async function run() {
        if (busy) return;
        busy = true;
        controller = new AbortController();
        resultArea.replaceChildren();
        updateButtons();
        try {
          const bytes = await readFileBytes(file);
          let output: Uint8Array;
          let method: string;
          if (mode === 'raster') {
            const preset = getRasterPreset(presetId);
            method = `Image-based, ${preset.label.toLowerCase()} (${preset.dpi} DPI, JPEG quality ${Math.round(preset.quality * 100)})`;
            progress.update(0, pageCount, 'Preparing…');
            output = await rasterizePdf(bytes, preset, {
              signal: controller.signal,
              onProgress: (done, total) => progress.update(done, total, `Compressing page ${done} of ${total}…`),
            });
          } else {
            method = 'Lossless optimisation';
            progress.indeterminate('Optimising…');
            output = await optimizePdf(bytes);
          }
          if (scope.isDisposed) return;

          const blob = toBlob(output, PDF_MIME);
          const change = describeSizeChange(file.size, blob.size);
          const name = outputFilename(file.name, '-compressed', 'pdf');
          const notice = change.smaller
            ? change.percentSaved < 5
              ? alertBox('info', 'Only a small reduction was possible.', mode === 'optimize' ? 'This PDF is already well optimised. The image-based method can reduce scans and image-heavy PDFs much more (with quality loss).' : 'This PDF is already compact.')
              : null
            : alertBox(
                'warning',
                'The file could not be made smaller.',
                mode === 'optimize'
                  ? 'This PDF is already efficiently stored. Keep using your original, or try the image-based method if quality loss is acceptable.'
                  : 'For text-based PDFs, page images can be larger than the original. Keep your original, or try the "Strong" setting.',
              );
          resultArea.replaceChildren(
            resultCard({
              title: change.smaller ? 'Compressed PDF ready' : 'Result is not smaller',
              notice,
              rows: [
                ['Method', method],
                ['Original size', formatBytes(file.size)],
                ['New size', formatBytes(blob.size)],
                ['Change', change.label],
              ],
              downloadLabel: change.smaller ? 'Download compressed PDF' : 'Download anyway',
              onDownload: () => downloadBlob(blob, name),
            }),
          );
          if (change.smaller) notify(`PDF compressed: ${change.label}.`, 'success');
        } catch (error) {
          if (isAbortError(error) || (error instanceof Error && error.name === 'RenderingCancelledException')) {
            notify('Compression cancelled.', 'info');
          } else {
            resultArea.replaceChildren(alertBox('error', 'Compression failed.', friendlyError(error)));
          }
        } finally {
          busy = false;
          controller = null;
          progress.hide();
          if (!scope.isDisposed) updateButtons();
        }
      }

      const changeFile = button('Choose another PDF', {
        variant: 'surface',
        small: true,
        onClick: () => {
          controller?.abort();
          workspace.replaceChildren();
          dropzone.el.hidden = false;
          dropzone.open();
        },
      });

      workspace.replaceChildren(
        panel('Document', fileInfoPanel([['File', file.name], ['Original size', formatBytes(file.size)], ['Pages', String(pageCount)]]), h('div', { class: 'actions' }, changeFile)),
        panel('Compression settings', modeGroup.el, rasterOptions, h('div', { class: 'actions' }, runButton, cancelButton), progress.el),
        resultArea,
      );
      updateButtons();
    }
  },
};

export default view;
