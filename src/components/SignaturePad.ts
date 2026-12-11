import { h } from '../utils/dom';
import { releaseCanvas } from '../utils/memory';

interface Point {
  x: number;
  y: number;
}

interface Stroke {
  color: string;
  width: number;
  points: Point[];
}

export interface TrimmedSignature {
  blob: Blob;
  width: number;
  height: number;
}

export interface SignaturePadHandle {
  el: HTMLElement;
  clear(): void;
  undo(): void;
  isEmpty(): boolean;
  setColor(color: string): void;
  setPenWidth(width: number): void;
  /** Exports only the inked area as a transparent PNG at high resolution. */
  exportTrimmed(): Promise<TrimmedSignature | null>;
  destroy(): void;
}

const EXPORT_SCALE = 4;

function drawStrokes(context: CanvasRenderingContext2D, strokes: readonly Stroke[], offset: Point = { x: 0, y: 0 }): void {
  context.lineCap = 'round';
  context.lineJoin = 'round';
  for (const stroke of strokes) {
    const points = stroke.points.map((p) => ({ x: p.x - offset.x, y: p.y - offset.y }));
    const first = points[0];
    if (!first) continue;
    context.strokeStyle = stroke.color;
    context.fillStyle = stroke.color;
    context.lineWidth = stroke.width;
    if (points.length === 1) {
      context.beginPath();
      context.arc(first.x, first.y, stroke.width / 2, 0, Math.PI * 2);
      context.fill();
      continue;
    }
    // Smooth the line with quadratic curves through segment midpoints.
    context.beginPath();
    context.moveTo(first.x, first.y);
    for (let i = 1; i < points.length - 1; i++) {
      const current = points[i] as Point;
      const next = points[i + 1] as Point;
      context.quadraticCurveTo(current.x, current.y, (current.x + next.x) / 2, (current.y + next.y) / 2);
    }
    const last = points[points.length - 1] as Point;
    context.lineTo(last.x, last.y);
    context.stroke();
  }
}

/** A drawing area that works with mouse, pen and touch (Pointer Events). */
export function createSignaturePad(onChange: () => void): SignaturePadHandle {
  const canvas = h('canvas', { class: 'signature-pad__canvas', attrs: { 'aria-label': 'Signature drawing area. Draw with a mouse, pen or finger.', role: 'img' } });
  const placeholder = h('span', { class: 'signature-pad__placeholder', attrs: { 'aria-hidden': 'true' }, text: 'Sign here' });
  const el = h('div', { class: 'signature-pad' }, canvas, h('span', { class: 'signature-pad__line', attrs: { 'aria-hidden': 'true' } }), placeholder);

  const strokes: Stroke[] = [];
  let color = '#1f1f1f';
  let penWidth = 3;
  let active: Stroke | null = null;

  const context = (): CanvasRenderingContext2D | null => canvas.getContext('2d');

  const redraw = () => {
    const ctx = context();
    if (!ctx) return;
    const ratio = window.devicePixelRatio || 1;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawStrokes(ctx, strokes);
    placeholder.hidden = strokes.length > 0;
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    redraw();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  const pointFrom = (event: PointerEvent): Point => {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  };

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    active = { color, width: penWidth, points: [pointFrom(event)] };
    strokes.push(active);
    redraw();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!active) return;
    const events = typeof event.getCoalescedEvents === 'function' ? event.getCoalescedEvents() : [event];
    for (const coalesced of events.length ? events : [event]) active.points.push(pointFrom(coalesced));
    redraw();
  });
  const finish = () => {
    if (!active) return;
    active = null;
    onChange();
  };
  canvas.addEventListener('pointerup', finish);
  canvas.addEventListener('pointercancel', finish);

  return {
    el,
    clear() {
      strokes.length = 0;
      redraw();
      onChange();
    },
    undo() {
      strokes.pop();
      redraw();
      onChange();
    },
    isEmpty: () => strokes.length === 0,
    setColor(value) {
      color = value;
    },
    setPenWidth(value) {
      penWidth = value;
    },
    async exportTrimmed() {
      if (strokes.length === 0) return null;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const stroke of strokes) {
        for (const p of stroke.points) {
          minX = Math.min(minX, p.x - stroke.width);
          minY = Math.min(minY, p.y - stroke.width);
          maxX = Math.max(maxX, p.x + stroke.width);
          maxY = Math.max(maxY, p.y + stroke.width);
        }
      }
      const width = Math.max(1, maxX - minX);
      const height = Math.max(1, maxY - minY);
      const output = document.createElement('canvas');
      output.width = Math.ceil(width * EXPORT_SCALE);
      output.height = Math.ceil(height * EXPORT_SCALE);
      const ctx = output.getContext('2d');
      if (!ctx) return null;
      ctx.scale(EXPORT_SCALE, EXPORT_SCALE);
      drawStrokes(ctx, strokes, { x: minX, y: minY });
      const blob = await new Promise<Blob | null>((resolve) => output.toBlob(resolve, 'image/png'));
      const result = blob ? { blob, width: output.width, height: output.height } : null;
      releaseCanvas(output);
      return result;
    },
    destroy() {
      observer.disconnect();
      strokes.length = 0;
      releaseCanvas(canvas);
    },
  };
}
