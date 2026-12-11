import { createDropzone } from '../../components/FileDropzone';
import { createProgress } from '../../components/ProgressBar';
import { button } from '../../components/Button';
import { alertBox, notify } from '../../components/Notification';
import { fileInfoPanel, imagePreview } from '../../components/FilePreview';
import { panel } from '../../components/ToolShell';
import { h } from '../../utils/dom';
import { LABEL_BY_KIND, LIMITS, type ImageKind } from '../../utils/file-validation';
import { describeSizeChange, formatBytes } from '../../utils/file-size';
import { downloadBlob, outputFilename, toBlob } from '../../utils/download';
import { friendlyError } from '../../utils/errors';
import type { ResourceScope } from '../../utils/memory';
import { yieldToBrowser } from '../../utils/memory';
import { createZip } from '../../utils/zip';
import { decodeImage, type DecodedImage, type EncodedImage } from '../../tools/image/encode';
import { acceptFiles } from '../shared';

export interface ProcessedImage extends EncodedImage {
  extension: string;
}

export interface BatchItem {
  id: number;
  file: File;
  kind: ImageKind;
  image: DecodedImage;
  originalUrl: string;
  result: (ProcessedImage & { url: string; name: string }) | null;
  error: string | null;
}

export interface ImageBatchOptions {
  scope: ResourceScope;
  container: HTMLElement;
  settings: HTMLElement;
  /** File-name suffix, e.g. "-compressed". */
  suffix: string;
  zipName: string;
  process: (item: BatchItem) => Promise<ProcessedImage>;
  onItemsChanged?: (items: readonly BatchItem[]) => void;
}

/**
 * Shared UI for batch image tools: add images, process them all with the
 * current settings (re-run automatically when settings change), compare
 * before/after, and download one or all results.
 */
export function createImageBatch(options: ImageBatchOptions) {
  const { scope } = options;
  let items: BatchItem[] = [];
  let nextId = 1;
  let generation = 0;
  let previewId: number | null = null;
  let timer = 0;

  const progress = createProgress();
  const list = h('ul', { class: 'image-list' });
  const summary = h('p', { class: 'muted', attrs: { 'aria-live': 'polite' } });
  const previewArea = h('div');
  const downloadAll = button('Download all (ZIP)', { variant: 'accent', onClick: () => downloadZip() });
  const removeAll = button('Remove all', { variant: 'surface', onClick: () => remove(items.map((item) => item.id)) });

  const dropzone = createDropzone({
    accept: ['jpeg', 'png', 'webp'],
    multiple: true,
    title: 'Drop images here',
    hint: `JPG, PNG or WebP · up to ${LIMITS.maxFiles} images, ${formatBytes(LIMITS.imageMaxBytes)} and ${LIMITS.imageMaxPixels / 1_000_000} megapixels each.`,
    onFiles: (files) => void add(files),
  });

  const resultsPanel = panel('Images', summary, list, h('div', { class: 'actions' }, downloadAll, removeAll));
  const settingsPanel = options.settings;
  options.container.append(dropzone.el, progress.el, settingsPanel, resultsPanel, previewArea);

  scope.add(() => {
    window.clearTimeout(timer);
    generation++;
    for (const item of items) item.image.bitmap.close();
    items = [];
  });

  function releaseResult(item: BatchItem) {
    if (item.result) scope.revoke(item.result.url);
    item.result = null;
  }

  function remove(ids: number[]) {
    const removing = new Set(ids);
    for (const item of items) {
      if (!removing.has(item.id)) continue;
      releaseResult(item);
      scope.revoke(item.originalUrl);
      item.image.bitmap.close();
    }
    items = items.filter((item) => !removing.has(item.id));
    if (previewId !== null && removing.has(previewId)) previewId = items[0]?.id ?? null;
    options.onItemsChanged?.(items);
    render();
  }

  async function add(files: File[]) {
    const accepted = await acceptFiles(files, { accept: ['jpeg', 'png', 'webp'], maxBytes: LIMITS.imageMaxBytes }, LIMITS.maxFiles - items.length);
    if (accepted.length === 0) return;
    progress.indeterminate('Reading images…');
    for (const { file, kind } of accepted) {
      try {
        const image = await decodeImage(file, kind as ImageKind);
        if (scope.isDisposed) {
          image.bitmap.close();
          return;
        }
        items.push({ id: nextId++, file, kind: kind as ImageKind, image, originalUrl: scope.objectUrl(file), result: null, error: null });
      } catch (error) {
        notify(`"${file.name}" was not added. ${friendlyError(error)}`, 'error');
      }
    }
    progress.hide();
    previewId ??= items[0]?.id ?? null;
    options.onItemsChanged?.(items);
    void processAll(false);
  }

  /**
   * Processes images with the current settings. With `all` = false only
   * images without a result are processed (e.g. newly added ones).
   * Newer runs cancel older ones.
   */
  async function processAll(all = true) {
    const run = ++generation;
    const queue = items.filter((item) => all || !item.result);
    for (const item of queue) {
      releaseResult(item);
      item.error = null;
    }
    render();
    for (const [index, item] of queue.entries()) {
      if (run !== generation || scope.isDisposed) return;
      progress.update(index, queue.length, `Processing image ${index + 1} of ${queue.length}…`);
      try {
        const processed = await options.process(item);
        if (run !== generation || scope.isDisposed || !items.includes(item)) return;
        item.result = { ...processed, url: scope.objectUrl(processed.blob), name: outputFilename(item.file.name, options.suffix, processed.extension) };
      } catch (error) {
        if (run !== generation) return;
        item.error = friendlyError(error, 'This image could not be processed.');
      }
      render();
      await yieldToBrowser();
    }
    if (run === generation) progress.hide();
  }

  function downloadZip() {
    const done = items.filter((item) => item.result);
    if (done.length === 0) return;
    void Promise.all(done.map(async (item) => ({ name: item.result?.name ?? 'image', data: new Uint8Array(await (item.result as ProcessedImage).blob.arrayBuffer()) }))).then((entries) => {
      downloadBlob(toBlob(createZip(entries), 'application/zip'), options.zipName);
    });
  }

  function sizeText(item: BatchItem): string {
    if (item.error) return `Failed: ${item.error}`;
    if (!item.result) return `${formatBytes(item.file.size)} → processing…`;
    return `${formatBytes(item.file.size)} → ${formatBytes(item.result.blob.size)} (${describeSizeChange(item.file.size, item.result.blob.size).label})`;
  }

  function renderPreview() {
    const item = items.find((candidate) => candidate.id === previewId);
    if (!item) {
      previewArea.replaceChildren();
      return;
    }
    const result = item.result;
    const change = result ? describeSizeChange(item.file.size, result.blob.size) : null;
    previewArea.replaceChildren(
      panel(
        `Preview: ${item.file.name}`,
        h(
          'div',
          { class: 'compare' },
          imagePreview(item.originalUrl, `Original ${item.file.name}`, `Original · ${LABEL_BY_KIND[item.kind]} · ${item.image.width}×${item.image.height} · ${formatBytes(item.file.size)}`),
          result
            ? imagePreview(result.url, `Result for ${item.file.name}`, `Result · ${result.extension.toUpperCase()} · ${result.width}×${result.height} · ${formatBytes(result.blob.size)}`)
            : h('div', { class: 'preview preview--empty', text: item.error ?? 'Processing…' }),
        ),
        result && change
          ? fileInfoPanel([
              ['Original', formatBytes(item.file.size)],
              ['Result', formatBytes(result.blob.size)],
              ['Change', change.label],
              ['Output file', result.name],
            ])
          : null,
        result && change && !change.smaller
          ? alertBox('info', 'The result is not smaller than the original.', 'Try a lower quality, a different format (WebP is usually smallest) or a smaller size. You can simply keep your original file.')
          : null,
      ),
    );
  }

  function render() {
    const done = items.filter((item) => item.result);
    const originalTotal = done.reduce((sum, item) => sum + item.file.size, 0);
    const resultTotal = done.reduce((sum, item) => sum + (item.result?.blob.size ?? 0), 0);
    summary.textContent = items.length
      ? `${items.length} image(s). ${done.length ? `Total: ${formatBytes(originalTotal)} → ${formatBytes(resultTotal)} (${describeSizeChange(originalTotal, resultTotal).label}).` : ''}`
      : 'No images added yet.';
    list.replaceChildren(
      ...items.map((item) =>
        h(
          'li',
          { class: `image-row${item.id === previewId ? ' is-selected' : ''}` },
          h('img', { class: 'image-row__thumb', attrs: { src: item.originalUrl, alt: '', loading: 'lazy' } }),
          h(
            'span',
            { class: 'image-row__main' },
            h('span', { class: 'image-row__name', text: item.file.name }),
            h('span', { class: 'image-row__meta', text: `${LABEL_BY_KIND[item.kind]} · ${item.image.width}×${item.image.height}${item.image.hasAlpha ? ' · transparent' : ''}` }),
            h('span', { class: `image-row__size${item.error ? ' is-error' : ''}`, text: sizeText(item) }),
          ),
          h(
            'span',
            { class: 'image-row__actions' },
            button('Preview', { small: true, variant: 'surface', ariaLabel: `Preview ${item.file.name}`, onClick: () => { previewId = item.id; render(); previewArea.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } }),
            button('Download', {
              small: true,
              variant: 'accent',
              disabled: !item.result,
              ariaLabel: `Download result for ${item.file.name}`,
              onClick: () => item.result && downloadBlob(item.result.blob, item.result.name),
            }),
            button('Remove', { small: true, variant: 'danger', ariaLabel: `Remove ${item.file.name}`, onClick: () => remove([item.id]) }),
          ),
        ),
      ),
    );
    resultsPanel.hidden = items.length === 0;
    downloadAll.disabled = done.length < 2;
    downloadAll.hidden = items.length < 2;
    renderPreview();
  }

  render();

  return {
    /** Call when settings change; re-processing is debounced. */
    schedule() {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void processAll(), 250);
    },
    items: () => items,
  };
}

