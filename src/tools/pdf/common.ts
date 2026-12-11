import type { PDFDocument } from 'pdf-lib';

export const PDF_MIME = 'application/pdf';

/** Marks output documents as produced by Anykit without touching other metadata. */
export function stampProducer(doc: PDFDocument): void {
  doc.setProducer('Anykit (processed locally in the browser)');
}

export type ProgressCallback = (done: number, total: number) => void;
