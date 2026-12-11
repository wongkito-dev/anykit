import type { ImageKind } from '../../utils/file-validation';
import { FORMAT_BY_KIND, encodeImage, scaledSize, type DecodedImage, type EncodedImage, type OutputFormat } from './encode';

export type CompressionLevel = 'low' | 'balanced' | 'high' | 'custom';

/** Quality used by each preset (JPG/WebP). "Low compression" = high quality. */
export const LEVEL_QUALITY: Record<Exclude<CompressionLevel, 'custom'>, number> = {
  low: 0.9,
  balanced: 0.75,
  high: 0.5,
};

export interface CompressSettings {
  level: CompressionLevel;
  /** 1..100, used when level is "custom". */
  customQuality: number;
  /** "original" keeps the input format. */
  format: OutputFormat | 'original';
  background: string;
  /** 1..100 percent of the original dimensions. 100 = unchanged. */
  scalePercent: number;
}

export function resolveQuality(settings: Pick<CompressSettings, 'level' | 'customQuality'>): number {
  if (settings.level === 'custom') return Math.min(100, Math.max(1, settings.customQuality)) / 100;
  return LEVEL_QUALITY[settings.level];
}

export function resolveFormat(kind: ImageKind, format: CompressSettings['format']): OutputFormat {
  return format === 'original' ? FORMAT_BY_KIND[kind] : format;
}

export async function compressImage(
  image: DecodedImage,
  kind: ImageKind,
  settings: CompressSettings,
): Promise<EncodedImage & { format: OutputFormat }> {
  const format = resolveFormat(kind, settings.format);
  const size = scaledSize(image.width, image.height, settings.scalePercent);
  const encoded = await encodeImage(image, {
    format,
    quality: resolveQuality(settings),
    background: settings.background,
    width: size.width,
    height: size.height,
  });
  return { ...encoded, format };
}
