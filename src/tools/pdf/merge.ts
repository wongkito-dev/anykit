import { PDFDocument } from 'pdf-lib';
import { openPdfForEditing } from '../../utils/pdf-loader';
import { UserFacingError, friendlyError, throwIfAborted } from '../../utils/errors';
import { stampProducer, type ProgressCallback } from './common';

export interface MergeSource {
  name: string;
  bytes: Uint8Array;
}

/** Combines PDFs in the given order into one new PDF. Inputs are not modified. */
export async function mergePdfs(
  sources: readonly MergeSource[],
  options: { onProgress?: ProgressCallback; signal?: AbortSignal } = {},
): Promise<Uint8Array> {
  if (sources.length < 2) throw new UserFacingError('Add at least two PDF files to merge.');
  const output = await PDFDocument.create();

  for (const [index, source] of sources.entries()) {
    throwIfAborted(options.signal);
    let document: PDFDocument;
    try {
      document = await openPdfForEditing(source.bytes);
    } catch (error) {
      throw new UserFacingError(`"${source.name}": ${friendlyError(error)}`);
    }
    const pages = await output.copyPages(document, document.getPageIndices());
    for (const page of pages) output.addPage(page);
    options.onProgress?.(index + 1, sources.length);
  }

  stampProducer(output);
  return output.save({ useObjectStreams: true });
}
