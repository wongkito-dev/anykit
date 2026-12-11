import { PDFDocument } from 'pdf-lib';
import { closePdf, openPdfForEditing, openPdfForRendering, renderPage } from '../../utils/pdf-loader';
import { UserFacingError, throwIfAborted } from '../../utils/errors';
import { releaseCanvas, yieldToBrowser } from '../../utils/memory';
import { stampProducer, type ProgressCallback } from './common';

export type PdfCompressionMode = 'optimize' | 'raster';

export interface RasterPreset {
  id: 'light' | 'balanced' | 'strong';
  label: string;
  /** Rendering resolution in dots per inch. */
  dpi: number;
  /** JPEG quality, 0..1. */
  quality: number;
  description: string;
}

export const RASTER_PRESETS: readonly RasterPreset[] = [
  { id: 'light', label: 'Light', dpi: 150, quality: 0.8, description: '150 DPI, high image quality' },
  { id: 'balanced', label: 'Balanced', dpi: 110, quality: 0.65, description: '110 DPI, good for screen reading' },
  { id: 'strong', label: 'Strong', dpi: 80, quality: 0.5, description: '80 DPI, smallest file, visible quality loss' },
];

export function getRasterPreset(id: string): RasterPreset {
  return RASTER_PRESETS.find((preset) => preset.id === id) ?? (RASTER_PRESETS[1] as RasterPreset);
}

/**
 * Lossless structural optimisation: rewrites the PDF with compressed object
 * streams and drops unreferenced objects. Text, links and forms are kept.
 * Savings are often small for PDFs that are already well-optimised.
 */
export async function optimizePdf(bytes: Uint8Array): Promise<Uint8Array> {
  const document = await openPdfForEditing(bytes);
  stampProducer(document);
  return document.save({ useObjectStreams: true, addDefaultPage: false });
}

function canvasToJpeg(canvas: HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new UserFacingError('Your browser could not encode a page image (it may be too large).'));
          return;
        }
        blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)), reject);
      },
      'image/jpeg',
      quality,
    );
  });
}

/**
 * LOSSY raster compression: every page is rendered to a JPEG image and placed
 * into a new PDF at the original page size. Selectable text, links, forms,
 * bookmarks and vector sharpness are lost. Only run after explicit consent.
 */
export async function rasterizePdf(
  bytes: Uint8Array,
  preset: RasterPreset,
  options: { onProgress?: ProgressCallback; signal?: AbortSignal } = {},
): Promise<Uint8Array> {
  const source = await openPdfForRendering(bytes);
  const output = await PDFDocument.create();
  const canvas = document.createElement('canvas');
  try {
    for (let pageNumber = 1; pageNumber <= source.numPages; pageNumber++) {
      throwIfAborted(options.signal);
      const page = await source.getPage(pageNumber);
      // Page size as displayed (rotation applied), in points.
      const { width, height } = page.getViewport({ scale: 1 });
      const rendering = renderPage(page, preset.dpi / 72, canvas);
      const abort = () => rendering.task.cancel();
      options.signal?.addEventListener('abort', abort, { once: true });
      try {
        await rendering.done;
      } finally {
        options.signal?.removeEventListener('abort', abort);
      }
      throwIfAborted(options.signal);
      const jpeg = await canvasToJpeg(canvas, preset.quality);
      const image = await output.embedJpg(jpeg);
      output.addPage([width, height]).drawImage(image, { x: 0, y: 0, width, height });
      page.cleanup();
      options.onProgress?.(pageNumber, source.numPages);
      await yieldToBrowser();
    }
  } finally {
    releaseCanvas(canvas);
    await closePdf(source);
  }
  stampProducer(output);
  return output.save({ useObjectStreams: true });
}
