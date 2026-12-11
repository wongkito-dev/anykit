import type { ImageKind } from '../../utils/file-validation';
import { FORMAT_BY_KIND, encodeImage, type DecodedImage, type EncodedImage, type OutputFormat } from './encode';

export interface ConvertSettings {
  target: OutputFormat;
  /** 1..100, for JPG and WebP output. */
  quality: number;
  /** Fills transparent areas when converting to JPG. */
  background: string;
}

export function isSameFormat(kind: ImageKind, target: OutputFormat): boolean {
  return FORMAT_BY_KIND[kind] === target;
}

/** Converts an image while keeping its exact pixel dimensions. */
export function convertImage(image: DecodedImage, settings: ConvertSettings): Promise<EncodedImage> {
  return encodeImage(image, {
    format: settings.target,
    quality: Math.min(100, Math.max(1, settings.quality)) / 100,
    background: settings.background,
  });
}
