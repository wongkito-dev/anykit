import { degrees, type PDFImage } from 'pdf-lib';
import { openPdfForEditing } from '../../utils/pdf-loader';
import { UserFacingError } from '../../utils/errors';
import { stampProducer } from './common';

/** A rectangle in PDF user-space units (points), unrotated page coordinates. */
export interface PdfRect {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface SignaturePlacement {
  /** 0-based page index. */
  pageIndex: number;
  rect: PdfRect;
}

export interface SignatureImage {
  bytes: Uint8Array;
  type: 'png' | 'jpeg';
}

export interface DrawParams {
  x: number;
  y: number;
  width: number;
  height: number;
  rotate: number;
}

export function normalizeRotation(angle: number): 0 | 90 | 180 | 270 {
  const normalized = (((Math.round(angle / 90) * 90) % 360) + 360) % 360;
  return normalized as 0 | 90 | 180 | 270;
}

/**
 * Works out how to draw an image so it fills `rect` and appears upright to
 * the reader, even when the page has a /Rotate value.
 *
 * pdf-lib rotates images counter-clockwise around their bottom-left anchor.
 * A page with /Rotate = r is displayed rotated r degrees clockwise, so the
 * image is rotated r degrees counter-clockwise to cancel it out.
 */
export function computeDrawParams(rect: PdfRect, pageRotation: number): DrawParams {
  const rotation = normalizeRotation(pageRotation);
  const spanX = rect.maxX - rect.minX;
  const spanY = rect.maxY - rect.minY;
  switch (rotation) {
    case 0:
      return { x: rect.minX, y: rect.minY, width: spanX, height: spanY, rotate: 0 };
    case 90:
      return { x: rect.maxX, y: rect.minY, width: spanY, height: spanX, rotate: 90 };
    case 180:
      return { x: rect.maxX, y: rect.maxY, width: spanX, height: spanY, rotate: 180 };
    case 270:
      return { x: rect.minX, y: rect.maxY, width: spanY, height: spanX, rotate: 270 };
  }
}

/** Embeds a visual signature image on the given pages and returns a new PDF. */
export async function signPdf(
  bytes: Uint8Array,
  signature: SignatureImage,
  placements: readonly SignaturePlacement[],
): Promise<Uint8Array> {
  if (placements.length === 0) throw new UserFacingError('Place the signature on at least one page.');
  const document = await openPdfForEditing(bytes);
  const pageCount = document.getPageCount();

  let image: PDFImage;
  try {
    image =
      signature.type === 'png' ? await document.embedPng(signature.bytes) : await document.embedJpg(signature.bytes);
  } catch {
    throw new UserFacingError('The signature image could not be read. Use a PNG or JPG image.');
  }

  for (const placement of placements) {
    if (placement.pageIndex < 0 || placement.pageIndex >= pageCount) {
      throw new UserFacingError(`Page ${placement.pageIndex + 1} does not exist in this document.`);
    }
    const page = document.getPage(placement.pageIndex);
    const params = computeDrawParams(placement.rect, page.getRotation().angle);
    if (params.width <= 0 || params.height <= 0) throw new UserFacingError('The signature area is empty.');
    page.drawImage(image, {
      x: params.x,
      y: params.y,
      width: params.width,
      height: params.height,
      rotate: degrees(params.rotate),
    });
  }

  stampProducer(document);
  return document.save({ useObjectStreams: true });
}

/**
 * Signature position on a page, as fractions (0..1) of the displayed page
 * width/height. The height is derived from the signature's aspect ratio so
 * the signature is never stretched.
 */
export interface Placement {
  fx: number;
  fy: number;
  fw: number;
}

export interface PlacementBox extends Placement {
  fh: number;
}

const MIN_FRACTION = 0.03;

/** Fraction height for a placement on a page of size pageW×pageH (any unit). */
export function placementHeight(fw: number, pageW: number, pageH: number, imageAspect: number): number {
  return (fw * pageW) / (pageH * imageAspect);
}

/** Keeps a placement fully on the page and at a sensible minimum size. */
export function clampPlacement(p: Placement, pageW: number, pageH: number, imageAspect: number): PlacementBox {
  let fw = Math.min(1, Math.max(MIN_FRACTION, p.fw));
  let fh = placementHeight(fw, pageW, pageH, imageAspect);
  if (fh > 1) {
    fw /= fh;
    fh = 1;
  }
  const fx = Math.min(1 - fw, Math.max(0, p.fx));
  const fy = Math.min(1 - fh, Math.max(0, p.fy));
  return { fx, fy, fw, fh };
}

/** A default placement near the bottom right, 30% of the page width. */
export function defaultPlacement(pageW: number, pageH: number, imageAspect: number): PlacementBox {
  const box = clampPlacement({ fx: 0, fy: 0, fw: 0.3 }, pageW, pageH, imageAspect);
  return clampPlacement({ fx: 0.95 - box.fw, fy: 0.92 - box.fh, fw: box.fw }, pageW, pageH, imageAspect);
}
