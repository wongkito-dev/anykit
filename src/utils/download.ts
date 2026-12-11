/** Removes characters that are unsafe in file names on common systems. */
export function sanitizeFilename(name: string, fallback = 'file'): string {
  const cleaned = name
    // eslint-disable-next-line no-control-regex
    .replace(/[\u0000-\u001f\u007f<>:"/\\|?*]+/g, '_')
    .replace(/^[\s.]+|[\s.]+$/g, '')
    .slice(0, 180);
  return cleaned || fallback;
}

export function stripExtension(name: string): string {
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

/** "report.pdf" + "-merged" + "pdf" -> "report-merged.pdf" */
export function outputFilename(originalName: string, suffix: string, extension: string): string {
  return sanitizeFilename(`${stripExtension(originalName)}${suffix}.${extension}`);
}

/**
 * Saves a Blob to the user's device. The data never leaves the browser:
 * a temporary object URL is clicked and revoked shortly after.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFilename(filename);
  link.rel = 'noopener';
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
  // Give the browser time to start the download before releasing the URL.
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Copies bytes into a fresh ArrayBuffer-backed array (Blob-compatible). */
export function toBlob(bytes: Uint8Array, type: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer], { type });
}
