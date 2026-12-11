import { describe, expect, it } from 'vitest';
import { clampPlacement, computeDrawParams, defaultPlacement, normalizeRotation, type PdfRect } from '../../src/tools/pdf/sign';

/** Corners covered by a pdf-lib image drawn with these params (CCW rotation around x,y). */
function coveredRect(p: ReturnType<typeof computeDrawParams>): PdfRect {
  const rad = (p.rotate * Math.PI) / 180;
  const ux = { x: Math.cos(rad), y: Math.sin(rad) }; // image width direction
  const uy = { x: -Math.sin(rad), y: Math.cos(rad) }; // image height direction
  const corners = [
    [0, 0],
    [p.width, 0],
    [0, p.height],
    [p.width, p.height],
  ].map(([w = 0, hgt = 0]) => ({ x: p.x + ux.x * w + uy.x * hgt, y: p.y + ux.y * w + uy.y * hgt }));
  const round = (n: number) => Math.round(n * 1000) / 1000;
  return {
    minX: round(Math.min(...corners.map((c) => c.x))),
    minY: round(Math.min(...corners.map((c) => c.y))),
    maxX: round(Math.max(...corners.map((c) => c.x))),
    maxY: round(Math.max(...corners.map((c) => c.y))),
  };
}

describe('computeDrawParams', () => {
  const rect: PdfRect = { minX: 100, minY: 200, maxX: 250, maxY: 260 };

  it.each([0, 90, 180, 270])('fills the target rectangle exactly at /Rotate %i', (rotation) => {
    const params = computeDrawParams(rect, rotation);
    expect(params.rotate).toBe(rotation);
    expect(coveredRect(params)).toEqual(rect);
  });

  it('keeps the image upright for the reader on rotated pages', () => {
    // On a page rotated 90° clockwise, the reader's "up" is user-space -x.
    const params = computeDrawParams(rect, 90);
    const rad = (params.rotate * Math.PI) / 180;
    const imageUp = { x: -Math.sin(rad), y: Math.cos(rad) };
    expect(Math.round(imageUp.x)).toBe(-1);
    expect(Math.round(imageUp.y)).toBe(0);
  });

  it('normalises unusual rotation values', () => {
    expect(normalizeRotation(-90)).toBe(270);
    expect(normalizeRotation(450)).toBe(90);
    expect(normalizeRotation(360)).toBe(0);
  });
});

describe('placement helpers', () => {
  it('keeps the signature on the page and preserves its aspect ratio', () => {
    const box = clampPlacement({ fx: 0.9, fy: 0.95, fw: 0.4 }, 600, 800, 3);
    expect(box.fx + box.fw).toBeLessThanOrEqual(1);
    expect(box.fy + box.fh).toBeLessThanOrEqual(1);
    expect((box.fw * 600) / (box.fh * 800)).toBeCloseTo(3);
  });
  it('enforces a minimum size and fits very tall images', () => {
    expect(clampPlacement({ fx: 0, fy: 0, fw: 0 }, 600, 800, 3).fw).toBeGreaterThan(0);
    const tall = clampPlacement({ fx: 0, fy: 0, fw: 1 }, 600, 800, 0.1);
    expect(tall.fh).toBeLessThanOrEqual(1);
  });
  it('creates a default placement inside the page', () => {
    const box = defaultPlacement(600, 800, 3);
    expect(box.fx).toBeGreaterThanOrEqual(0);
    expect(box.fy + box.fh).toBeLessThanOrEqual(1);
  });
});
