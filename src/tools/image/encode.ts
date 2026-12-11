/**
 * Shared image decode/encode helpers built only on native browser APIs
 * (createImageBitmap, Canvas, Blob). No image library is used.
 */
import type { ImageKind } from '../../utils/file-validation';
import { checkImageDimensions } from '../../utils/file-validation';
import { UserFacingError } from '../../utils/errors';
import { releaseCanvas } from '../../utils/memory';

export type OutputFormat = 'image/jpeg' | 'image/png' | 'image/webp';

export const FORMAT_INFO: Record<OutputFormat, { label: string; extension: string; lossy: boolean; alpha: boolean }> = {
  'image/jpeg': { label: 'JPG', extension: 'jpg', lossy: true, alpha: false },
  'image/png': { label: 'PNG', extension: 'png', lossy: false, alpha: true },
  'image/webp': { label: 'WebP', extension: 'webp', lossy: true, alpha: true },
};

export const FORMAT_BY_KIND: Record<ImageKind, OutputFormat> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
};

export interface DecodedImage {
  bitmap: ImageBitmap;
  width: number;
  height: number;
  hasAlpha: boolean;
}

/**
 * Checks for transparent pixels on a downscaled copy (fast, and any
 * transparent pixel lowers the averaged alpha of its block).
 */
function detectAlpha(bitmap: ImageBitmap): boolean {
  const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return true;
  context.drawImage(bitmap, 0, 0, width, height);
  const data = context.getImageData(0, 0, width, height).data;
  releaseCanvas(canvas);
  for (let i = 3; i < data.length; i += 4) {
    if ((data[i] ?? 255) < 255) return true;
  }
  return false;
}

/** Decodes an image file. EXIF orientation is applied by the browser. */
export async function decodeImage(file: Blob, kind: ImageKind): Promise<DecodedImage> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new UserFacingError('The image could not be decoded. It may be damaged or in an unsupported format.');
  }
  const problem = checkImageDimensions(bitmap.width, bitmap.height);
  if (problem) {
    bitmap.close();
    throw new UserFacingError(problem);
  }
  const hasAlpha = kind === 'jpeg' ? false : detectAlpha(bitmap);
  return { bitmap, width: bitmap.width, height: bitmap.height, hasAlpha };
}

export interface EncodeOptions {
  format: OutputFormat;
  /** 0..1, used for JPG and WebP only. */
  quality?: number;
  /** Background colour used where the output format has no transparency. */
  background?: string;
  /** Output size; defaults to the original dimensions (never changed silently). */
  width?: number;
  height?: number;
}

export interface EncodedImage {
  blob: Blob;
  width: number;
  height: number;
}

export function clampQuality(quality: number): number {
  if (!Number.isFinite(quality)) return 0.8;
  return Math.min(1, Math.max(0.01, quality));
}

export function scaledSize(width: number, height: number, percent: number): { width: number; height: number } {
  const factor = Math.min(100, Math.max(1, percent)) / 100;
  return { width: Math.max(1, Math.round(width * factor)), height: Math.max(1, Math.round(height * factor)) };
}

export async function encodeImage(image: DecodedImage, options: EncodeOptions): Promise<EncodedImage> {
  const width = options.width ?? image.width;
  const height = options.height ?? image.height;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new UserFacingError('Your browser could not create a drawing canvas.');

  if (!FORMAT_INFO[options.format].alpha) {
    // JPG has no transparency: fill it with the chosen background colour.
    context.fillStyle = options.background ?? '#ffffff';
    context.fillRect(0, 0, width, height);
  }
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(image.bitmap, 0, 0, width, height);

  const quality = FORMAT_INFO[options.format].lossy ? clampQuality(options.quality ?? 0.8) : undefined;
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, options.format, quality));
    if (!blob) throw new UserFacingError('Your browser could not encode this image (it may be too large).');
    // Browsers that cannot encode a format silently fall back to PNG.
    if (blob.type !== options.format) {
      throw new UserFacingError(
        `Your browser cannot create ${FORMAT_INFO[options.format].label} images. Try another format or browser.`,
      );
    }
    return { blob, width, height };
  } finally {
    releaseCanvas(canvas);
  }
}
