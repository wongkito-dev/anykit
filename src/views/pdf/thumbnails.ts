import type { PDFDocumentProxy } from 'pdfjs-dist';
import { renderPage } from '../../utils/pdf-loader';
import type { ResourceScope } from '../../utils/memory';

/**
 * Renders page thumbnails lazily (only when scrolled into view) and one at a
 * time, so documents with hundreds of pages stay responsive.
 */
export function createThumbnailRenderer(doc: PDFDocumentProxy, scope: ResourceScope, cssWidth = 132) {
  const queue: { page: number; canvas: HTMLCanvasElement }[] = [];
  let running = false;

  const pump = async () => {
    if (running) return;
    running = true;
    while (queue.length > 0 && !scope.isDisposed) {
      const job = queue.shift();
      if (!job) break;
      try {
        const page = await doc.getPage(job.page);
        const base = page.getViewport({ scale: 1 });
        const scale = (cssWidth * Math.min(2, window.devicePixelRatio || 1)) / base.width;
        await renderPage(page, scale, job.canvas).done;
        job.canvas.classList.add('is-rendered');
        page.cleanup();
      } catch {
        job.canvas.classList.add('is-failed');
      }
    }
    running = false;
  };

  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        observer.unobserve(entry.target);
        const canvas = entry.target as HTMLCanvasElement;
        queue.push({ page: Number(canvas.dataset.page), canvas });
      }
      void pump();
    },
    { rootMargin: '300px' },
  );
  scope.add(() => {
    observer.disconnect();
    queue.length = 0;
  });

  return {
    observe(canvas: HTMLCanvasElement, page: number) {
      canvas.dataset.page = String(page);
      observer.observe(canvas);
    },
  };
}
