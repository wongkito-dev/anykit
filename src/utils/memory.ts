/**
 * Tracks temporary browser resources (object URLs, image bitmaps, listeners)
 * for one page or tool and releases them all when the user leaves it.
 *
 * Note: JavaScript cannot guarantee that memory is securely erased; releasing
 * references lets the browser's garbage collector reclaim it.
 */
export class ResourceScope {
  private readonly urls = new Set<string>();
  private readonly cleanups = new Set<() => void>();
  private disposed = false;

  get isDisposed(): boolean {
    return this.disposed;
  }

  objectUrl(blob: Blob): string {
    const url = URL.createObjectURL(blob);
    if (this.disposed) {
      URL.revokeObjectURL(url);
      return '';
    }
    this.urls.add(url);
    return url;
  }

  revoke(url: string | null | undefined): void {
    if (url && this.urls.delete(url)) URL.revokeObjectURL(url);
  }

  /** Registers a cleanup callback. Returns a function that runs and removes it early. */
  add(cleanup: () => void): () => void {
    if (this.disposed) {
      cleanup();
      return () => undefined;
    }
    this.cleanups.add(cleanup);
    return () => {
      if (this.cleanups.delete(cleanup)) cleanup();
    };
  }

  listen<K extends keyof WindowEventMap>(
    target: Window,
    type: K,
    handler: (event: WindowEventMap[K]) => void,
    options?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, handler, options);
    this.add(() => target.removeEventListener(type, handler, options));
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const url of this.urls) URL.revokeObjectURL(url);
    this.urls.clear();
    for (const cleanup of this.cleanups) {
      try {
        cleanup();
      } catch {
        // Cleanup must never break navigation.
      }
    }
    this.cleanups.clear();
  }
}

/** Shrinks a canvas to 0×0 so browsers can free its backing store quickly. */
export function releaseCanvas(canvas: HTMLCanvasElement | OffscreenCanvas): void {
  canvas.width = 0;
  canvas.height = 0;
}

/** Lets the browser paint and handle input between heavy steps. */
export function yieldToBrowser(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
