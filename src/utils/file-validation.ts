/**
 * File validation. The real file signature ("magic bytes") is the source of
 * truth; the file extension and the browser-reported MIME type are only used
 * to warn the user when they disagree with the content.
 */

export type FileKind = 'pdf' | 'png' | 'jpeg' | 'webp';
export type ImageKind = Exclude<FileKind, 'pdf'>;

export const MIME_BY_KIND: Record<FileKind, string> = {
  pdf: 'application/pdf',
  png: 'image/png',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
};

export const EXTENSIONS_BY_KIND: Record<FileKind, readonly string[]> = {
  pdf: ['pdf'],
  png: ['png'],
  jpeg: ['jpg', 'jpeg', 'jfif'],
  webp: ['webp'],
};

export const LABEL_BY_KIND: Record<FileKind, string> = {
  pdf: 'PDF',
  png: 'PNG',
  jpeg: 'JPG',
  webp: 'WebP',
};

const MB = 1024 * 1024;

export const LIMITS = {
  /** Per-file limits. Browsers keep everything in RAM, so stay realistic. */
  pdfMaxBytes: 200 * MB,
  imageMaxBytes: 60 * MB,
  /** 50 megapixels. Larger canvases fail on many (especially mobile) browsers. */
  imageMaxPixels: 50_000_000,
  maxFiles: 30,
} as const;

/** How many leading bytes are inspected. PDF headers may be preceded by junk. */
export const HEADER_BYTES = 1024;

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false;
  return signature.every((value, index) => bytes[offset + index] === value);
}

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

function findPdfHeader(bytes: Uint8Array): boolean {
  const limit = Math.min(bytes.length, HEADER_BYTES) - PDF_MAGIC.length;
  for (let i = 0; i <= limit; i++) {
    if (startsWith(bytes, PDF_MAGIC, i)) return true;
  }
  return false;
}

/** Detects the real file type from its first bytes. */
export function detectFileKind(bytes: Uint8Array): FileKind | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'png';
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'jpeg';
  // "RIFF" .... "WEBP"
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) {
    return 'webp';
  }
  if (findPdfHeader(bytes)) return 'pdf';
  return null;
}

export function getExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 && dot < name.length - 1 ? name.slice(dot + 1).toLowerCase() : '';
}

export type ValidationResult =
  | { ok: true; kind: FileKind; warning?: string }
  | { ok: false; reason: string };

export interface ValidationInput {
  name: string;
  size: number;
  /** MIME type reported by the browser (may be empty). */
  type: string;
  header: Uint8Array;
}

export interface ValidationRules {
  accept: readonly FileKind[];
  maxBytes: number;
}

/** Pure validation logic, separated from File I/O so it can be unit tested. */
export function validateFileData(input: ValidationInput, rules: ValidationRules): ValidationResult {
  const allowed = rules.accept.map((kind) => LABEL_BY_KIND[kind]).join(', ');
  if (input.size === 0) return { ok: false, reason: 'The file is empty.' };
  if (input.size > rules.maxBytes) {
    return {
      ok: false,
      reason: `The file is too large (limit ${Math.round(rules.maxBytes / MB)} MB per file).`,
    };
  }

  const kind = detectFileKind(input.header);
  if (!kind || !rules.accept.includes(kind)) {
    return {
      ok: false,
      reason: kind
        ? `This is a ${LABEL_BY_KIND[kind]} file. Accepted here: ${allowed}.`
        : `Unsupported or unrecognised file. Accepted here: ${allowed}.`,
    };
  }

  const extension = getExtension(input.name);
  const extensionMatches = EXTENSIONS_BY_KIND[kind].includes(extension);
  const mimeMatches = input.type === '' || input.type === MIME_BY_KIND[kind] || input.type === 'image/jpg';
  if (!extensionMatches || !mimeMatches) {
    return {
      ok: true,
      kind,
      warning: `The file name or type does not match its content. It was detected as ${LABEL_BY_KIND[kind]}.`,
    };
  }
  return { ok: true, kind };
}

export async function readHeader(file: Blob, length = HEADER_BYTES): Promise<Uint8Array> {
  return new Uint8Array(await file.slice(0, length).arrayBuffer());
}

export async function validateFile(file: File, rules: ValidationRules): Promise<ValidationResult> {
  try {
    const header = await readHeader(file);
    return validateFileData({ name: file.name, size: file.size, type: file.type, header }, rules);
  } catch {
    return { ok: false, reason: 'The file could not be read.' };
  }
}

export function checkImageDimensions(width: number, height: number): string | null {
  if (width <= 0 || height <= 0) return 'The image has invalid dimensions.';
  if (width * height > LIMITS.imageMaxPixels) {
    return `The image is too large (${width}×${height}). Limit: ${LIMITS.imageMaxPixels / 1_000_000} megapixels.`;
  }
  return null;
}
