import { describe, expect, it } from 'vitest';
import { PDFDocument, degrees, StandardFonts } from 'pdf-lib';
import { mergePdfs } from '../../src/tools/pdf/merge';
import { extractPages, getPageCount, splitIntoSinglePages } from '../../src/tools/pdf/split';
import { signPdf } from '../../src/tools/pdf/sign';
import { optimizePdf } from '../../src/tools/pdf/compress';
import { UserFacingError } from '../../src/utils/errors';

// 1×1 red PNG.
const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0),
);

/** Creates a PDF whose pages carry their label as text, sized by index. */
async function makePdf(labels: string[], rotate = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  labels.forEach((label, index) => {
    const page = doc.addPage([300 + index, 400]);
    page.drawText(label, { x: 20, y: 350, size: 20, font });
    if (rotate) page.setRotation(degrees(rotate));
  });
  return doc.save();
}

async function pageWidths(bytes: Uint8Array): Promise<number[]> {
  const doc = await PDFDocument.load(bytes);
  return doc.getPages().map((page) => page.getWidth());
}

describe('mergePdfs', () => {
  it('merges documents in the given order', async () => {
    const a = await makePdf(['A1', 'A2']);
    const b = await makePdf(['B1']);
    const merged = await mergePdfs([
      { name: 'b.pdf', bytes: b },
      { name: 'a.pdf', bytes: a },
    ]);
    expect(await getPageCount(merged)).toBe(3);
    expect(await pageWidths(merged)).toEqual([300, 300, 301]);
  });

  it('does not modify the input bytes', async () => {
    const a = await makePdf(['A1']);
    const copy = a.slice();
    await mergePdfs([{ name: 'a', bytes: a }, { name: 'a2', bytes: a }]);
    expect(a).toEqual(copy);
  });

  it('requires two files and names a broken file', async () => {
    const a = await makePdf(['A1']);
    await expect(mergePdfs([{ name: 'a', bytes: a }])).rejects.toThrow(UserFacingError);
    await expect(mergePdfs([{ name: 'a.pdf', bytes: a }, { name: 'broken.pdf', bytes: new TextEncoder().encode('%PDF-1.7 nonsense') }])).rejects.toThrow(/broken\.pdf/);
  });
});

describe('split', () => {
  it('extracts selected pages in order', async () => {
    const source = await makePdf(['1', '2', '3', '4', '5']);
    const result = await extractPages(source, [2, 4, 5]);
    expect(await pageWidths(result)).toEqual([301, 303, 304]);
  });

  it('creates one PDF per page', async () => {
    const source = await makePdf(['1', '2', '3']);
    const parts = await splitIntoSinglePages(source, [1, 2, 3]);
    expect(parts.map((part) => part.page)).toEqual([1, 2, 3]);
    for (const part of parts) expect(await getPageCount(part.bytes)).toBe(1);
  });

  it('rejects pages that do not exist', async () => {
    const source = await makePdf(['1', '2']);
    await expect(extractPages(source, [3])).rejects.toThrow(UserFacingError);
    await expect(extractPages(source, [])).rejects.toThrow(UserFacingError);
  });

  it('rejects corrupted PDFs with a friendly error', async () => {
    await expect(getPageCount(new TextEncoder().encode('%PDF-1.4 not really'))).rejects.toThrow(/damaged|not a valid/);
  });
});

describe('signPdf', () => {
  it('embeds the signature image on the chosen pages', async () => {
    const source = await makePdf(['1', '2']);
    const signed = await signPdf(source, { bytes: PNG, type: 'png' }, [
      { pageIndex: 1, rect: { minX: 100, minY: 50, maxX: 250, maxY: 100 } },
    ]);
    const doc = await PDFDocument.load(signed);
    expect(doc.getPageCount()).toBe(2);
    const text = new TextDecoder('latin1').decode(signed);
    expect(text).toMatch(/\/Subtype\s*\/Image/);
    expect(signed.length).toBeGreaterThan(source.length);
  });

  it('works on rotated pages', async () => {
    const source = await makePdf(['1'], 90);
    const signed = await signPdf(source, { bytes: PNG, type: 'png' }, [{ pageIndex: 0, rect: { minX: 10, minY: 10, maxX: 60, maxY: 160 } }]);
    expect(await getPageCount(signed)).toBe(1);
  });

  it('validates placements and images', async () => {
    const source = await makePdf(['1']);
    await expect(signPdf(source, { bytes: PNG, type: 'png' }, [])).rejects.toThrow(UserFacingError);
    await expect(signPdf(source, { bytes: PNG, type: 'png' }, [{ pageIndex: 5, rect: { minX: 0, minY: 0, maxX: 1, maxY: 1 } }])).rejects.toThrow(/does not exist/);
    await expect(signPdf(source, { bytes: new Uint8Array([1, 2, 3]), type: 'png' }, [{ pageIndex: 0, rect: { minX: 0, minY: 0, maxX: 1, maxY: 1 } }])).rejects.toThrow(/signature image/);
  });
});

describe('optimizePdf', () => {
  it('produces a valid PDF with the same pages', async () => {
    const source = await makePdf(['1', '2', '3']);
    const optimized = await optimizePdf(source);
    expect(await pageWidths(optimized)).toEqual([300, 301, 302]);
  });
});
