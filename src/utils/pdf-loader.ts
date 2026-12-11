/**
 * PDF library helpers. This module is only imported by the lazily-loaded PDF
 * tools, so nothing PDF-related is downloaded until the user opens a PDF tool.
 * PDF.js itself is loaded on demand (only tools that render pages need it).
 * All assets are served from Anykit's own origin.
 */
import type { PDFDocumentProxy, PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { PDFDocument } from 'pdf-lib';
import { UserFacingError } from './errors';

type PdfjsModule = typeof import('pdfjs-dist');

let pdfjsPromise: Promise<PdfjsModule> | null = null;

export function loadPdfjs(): Promise<PdfjsModule> {
  pdfjsPromise ??= (async () => {
    const [pdfjs, worker] = await Promise.all([
      import('pdfjs-dist'),
      import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
    ]);
    pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
    return pdfjs;
  })().catch((error: unknown) => {
    pdfjsPromise = null;
    throw error;
  });
  return pdfjsPromise;
}

function assetUrl(folder: string): string {
  return new URL(`pdfjs/${folder}/`, document.baseURI).href;
}

/**
 * Opens a PDF for previewing/rendering with PDF.js. The bytes are copied
 * because PDF.js transfers (detaches) the buffer it receives to its worker.
 */
const loadingTasks = new WeakMap<PDFDocumentProxy, { destroy(): Promise<void> }>();

export async function openPdfForRendering(bytes: Uint8Array): Promise<PDFDocumentProxy> {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({
    data: bytes.slice(),
    wasmUrl: assetUrl('wasm'),
    cMapUrl: assetUrl('cmaps'),
    cMapPacked: true,
    standardFontDataUrl: assetUrl('standard_fonts'),
    iccUrl: assetUrl('iccs'),
    enableXfa: false,
    verbosity: 0,
  });
  try {
    const doc = await task.promise;
    loadingTasks.set(doc, task);
    return doc;
  } catch (error) {
    void task.destroy();
    throw error;
  }
}

/** Releases a document opened with openPdfForRendering (and its worker data). */
export async function closePdf(doc: PDFDocumentProxy | null | undefined): Promise<void> {
  if (!doc) return;
  const task = loadingTasks.get(doc);
  loadingTasks.delete(doc);
  try {
    await task?.destroy();
  } catch {
    // Already destroyed.
  }
}

/** Loads a PDF for editing with pdf-lib. Encrypted PDFs are rejected clearly. */
export async function openPdfForEditing(bytes: Uint8Array): Promise<PDFDocument> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false });
    // pdf-lib tolerates some broken files at load time; make sure the page
    // tree is actually readable before handing the document to a tool.
    if (doc.getPageCount() < 1) throw new Error('No pages');
    return doc;
  } catch (error) {
    if (error instanceof Error && error.name === 'EncryptedPDFError') {
      throw new UserFacingError(
        'This PDF is password-protected or encrypted. Remove the protection in your PDF app first, then try again.',
      );
    }
    throw new UserFacingError('This PDF appears to be damaged or is not a valid PDF.');
  }
}

/** Safari limits canvases to ~16.7M pixels; stay below it everywhere. */
export const MAX_CANVAS_PIXELS = 16_000_000;

export interface RenderedPage {
  canvas: HTMLCanvasElement;
  /** CSS-pixel size of the rendered page at the requested scale. */
  width: number;
  height: number;
}

/**
 * Renders a page into a canvas. `scale` 1 = 72 DPI. The canvas pixel size is
 * capped to MAX_CANVAS_PIXELS. Returns the cancellable render task promise.
 */
export function renderPage(
  page: PDFPageProxy,
  scale: number,
  canvas: HTMLCanvasElement = document.createElement('canvas'),
  background = '#ffffff',
): { task: RenderTask; done: Promise<RenderedPage> } {
  let viewport = page.getViewport({ scale });
  const pixels = viewport.width * viewport.height;
  if (pixels > MAX_CANVAS_PIXELS) {
    viewport = page.getViewport({ scale: scale * Math.sqrt(MAX_CANVAS_PIXELS / pixels) });
  }
  canvas.width = Math.max(1, Math.floor(viewport.width));
  canvas.height = Math.max(1, Math.floor(viewport.height));
  const task = page.render({ canvas, viewport, background });
  return {
    task,
    done: task.promise.then(() => ({ canvas, width: viewport.width, height: viewport.height })),
  };
}
