/** An error whose message is safe and helpful to show to the user. */
export class UserFacingError extends Error {
  override name = 'UserFacingError';
}

/**
 * Converts any thrown value into a short user message. Never exposes stack
 * traces, internal paths or file contents.
 */
export function friendlyError(error: unknown, fallback = 'Something went wrong while processing the file.'): string {
  if (error instanceof UserFacingError) return error.message;
  const name = error instanceof Error ? error.name : '';
  const message = error instanceof Error ? error.message : '';

  if (name === 'PasswordException' || name === 'EncryptedPDFError' || /encrypt/i.test(message)) {
    return 'This PDF is password-protected or encrypted. Remove the protection in your PDF app first, then try again.';
  }
  if (name === 'InvalidPDFException' || /invalid pdf|failed to parse|no pdf header/i.test(message)) {
    return 'This PDF appears to be damaged or is not a valid PDF.';
  }
  if (name === 'AbortError') return 'Processing was cancelled.';
  if (name === 'EncodingError' || name === 'InvalidStateError') {
    return 'The image could not be decoded. It may be damaged or in an unsupported format.';
  }
  if (error instanceof RangeError || /out of memory|allocation failed/i.test(message)) {
    return 'Your browser ran out of memory. Try a smaller file or close other tabs.';
  }
  return fallback;
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export function throwIfAborted(signal?: AbortSignal): void {
  if (signal?.aborted) throw new DOMException('Cancelled', 'AbortError');
}
