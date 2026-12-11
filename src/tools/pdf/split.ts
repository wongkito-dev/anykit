import { PDFDocument } from 'pdf-lib';
import { openPdfForEditing } from '../../utils/pdf-loader';
import { UserFacingError, throwIfAborted } from '../../utils/errors';
import { stampProducer, type ProgressCallback } from './common';

function validatePages(pages: readonly number[], total: number): void {
  if (pages.length === 0) throw new UserFacingError('Select at least one page.');
  for (const page of pages) {
    if (!Number.isInteger(page) || page < 1 || page > total) {
      throw new UserFacingError(`Page ${page} does not exist in this document.`);
    }
  }
}

async function copyIntoNewDocument(source: PDFDocument, pages: readonly number[]): Promise<Uint8Array> {
  const output = await PDFDocument.create();
  const copied = await output.copyPages(source, pages.map((page) => page - 1));
  for (const page of copied) output.addPage(page);
  stampProducer(output);
  return output.save({ useObjectStreams: true });
}

/** Creates one PDF containing the given 1-based pages, in the given order. */
export async function extractPages(bytes: Uint8Array, pages: readonly number[]): Promise<Uint8Array> {
  const source = await openPdfForEditing(bytes);
  validatePages(pages, source.getPageCount());
  return copyIntoNewDocument(source, pages);
}

export interface SinglePagePdf {
  page: number;
  bytes: Uint8Array;
}

/** Creates one separate PDF per given page. */
export async function splitIntoSinglePages(
  bytes: Uint8Array,
  pages: readonly number[],
  options: { onProgress?: ProgressCallback; signal?: AbortSignal } = {},
): Promise<SinglePagePdf[]> {
  const source = await openPdfForEditing(bytes);
  validatePages(pages, source.getPageCount());
  const results: SinglePagePdf[] = [];
  for (const [index, page] of pages.entries()) {
    throwIfAborted(options.signal);
    results.push({ page, bytes: await copyIntoNewDocument(source, [page]) });
    options.onProgress?.(index + 1, pages.length);
  }
  return results;
}

export async function getPageCount(bytes: Uint8Array): Promise<number> {
  return (await openPdfForEditing(bytes)).getPageCount();
}
