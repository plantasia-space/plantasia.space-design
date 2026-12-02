// The cheap per-frame pass, shared by all six DNA figures.
//
// Every figure separates a one-time BUILD (L-system expansion, turtle walk, sphere
// slerp/warp — see the per-section modules) from this DRAW, which only fits the
// already-built segments to the canvas and strokes them. An animation loop redraws
// by calling `drawSegments` alone; it never rebuilds geometry.
//
// The arithmetic here is a verbatim lift of the six near-identical `draw()` copies
// that lived in plantasia.space-root, because these figures are already released and
// on cards: the same inputs must keep producing the same pixels. Do not "clean up"
// the padding, the rounding, or the order of operations.

import type { Bounds, Seg } from "./turtle2d";

export type DrawOptions = {
  /** Fully resolved stroke colour. Sections resolve their own CSS fallback first. */
  color: string;
  /** Line width multiplier, scaled by devicePixelRatio (default 1.5). */
  lineWidth?: number;
  /**
   * Device pixel ratio override. Defaults to `window.devicePixelRatio`. Pass it
   * explicitly to render a figure at a fixed ratio independent of the display.
   */
  dpr?: number;
};

/** The fit that maps model-space coordinates onto a canvas, with the 12px inset. */
export type FitTransform = { scale: number; tx: number; ty: number };

/**
 * Resize the canvas backing store to its CSS box and return the model→device fit.
 *
 * Exported so a caller can compute where a figure's points LAND — hit-testing, placing a label,
 * measuring — without drawing. It is not yet a compositing seam: `drawSegments` always recomputes
 * the fit (which reassigns `canvas.width`, wiping the canvas) and clears, so two figures cannot be
 * layered onto one canvas through this API. That would need a stroke that accepts a supplied fit.
 */
export function fitToCanvas(
  canvas: HTMLCanvasElement,
  bounds: Bounds,
  dpr = typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1
): FitTransform {
  const cssW = canvas.clientWidth || 320;
  const cssH = canvas.clientHeight || 320;
  canvas.width = Math.floor(cssW * dpr);
  canvas.height = Math.floor(cssH * dpr);

  // A figure with nothing in it leaves the bounds at their +/-Infinity seeds (the world
  // figure at cleavage stage 0 has a single cell and so no edges). The arithmetic below
  // would turn those into a NaN translate, which silently poisons every later moveTo.
  // Nothing to draw either way — return a transform that maps to the padding origin.
  if (
    !Number.isFinite(bounds.minX) ||
    !Number.isFinite(bounds.minY) ||
    !Number.isFinite(bounds.maxX) ||
    !Number.isFinite(bounds.maxY)
  ) {
    return { scale: 0, tx: 12 * dpr, ty: 12 * dpr };
  }

  const w = bounds.maxX - bounds.minX || 1;
  const h = bounds.maxY - bounds.minY || 1;
  const sx = (canvas.width - 24 * dpr) / w;
  const sy = (canvas.height - 24 * dpr) / h;
  const scale = Math.min(sx, sy);
  return {
    scale,
    tx: 12 * dpr + -bounds.minX * scale,
    ty: 12 * dpr + -bounds.minY * scale,
  };
}

/** Fit the built segments to the canvas and stroke them. Safe to call every frame. */
export function drawSegments(
  canvas: HTMLCanvasElement,
  segs: Seg[],
  bounds: Bounds,
  { color, lineWidth = 1.5, dpr }: DrawOptions
): void {
  const ratio = dpr ?? (typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1);
  const { scale, tx, ty } = fitToCanvas(canvas, bounds, ratio);

  const ctx = canvas.getContext("2d")!;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.lineWidth = Math.max(1, Math.round(lineWidth * ratio));
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.strokeStyle = color;

  ctx.beginPath();
  for (const [x1, y1, x2, y2] of segs) {
    // The bounds guard above catches a figure with no extent, but not a figure whose SEGMENTS carry
    // NaN while its bounds stay finite — a walk that took a NaN step never moved the turtle, so the
    // bounds it reports are the origin. Those coordinates would reach `moveTo` and poison the rest
    // of the path, which is the exact failure the guard exists to prevent; skipping the segment
    // closes the other half of the door. Valid figures pay four finite checks per segment and are
    // otherwise untouched — the arithmetic below is unchanged.
    if (!Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(x2) || !Number.isFinite(y2))
      continue;
    ctx.moveTo(x1 * scale + tx, y1 * scale + ty);
    ctx.lineTo(x2 * scale + tx, y2 * scale + ty);
  }
  ctx.stroke();
  ctx.restore();
}

// ── Stroke colour fallbacks ──────────────────────────────────────────────────
// Each section fell back to a different CSS source when no `canvasColor` was given.
// They are kept apart rather than unified: changing which variable a figure reads
// would change already-released art. `||` (not `??`) throughout, matching the
// originals — an empty computed value falls through to the next source.

/** `--color-border`, trimmed. Used by the world, society and history figures. */
export function borderStroke(canvas: HTMLCanvasElement, fallback: string): string {
  const base = getComputedStyle(canvas).getPropertyValue("--color-border") || fallback;
  return base.trim();
}

/** `--color-border`, untrimmed. The geography figure's original behaviour. */
export function borderStrokeRaw(canvas: HTMLCanvasElement, fallback: string): string {
  return getComputedStyle(canvas).getPropertyValue("--color-border") || fallback;
}

/** `--color-foreground`, untrimmed. The fauna figure's original behaviour. */
export function foregroundStroke(canvas: HTMLCanvasElement, fallback: string): string {
  return getComputedStyle(canvas).getPropertyValue("--color-foreground") || fallback;
}

/** The computed `color` property. The flora figure's original behaviour. */
export function textStroke(canvas: HTMLCanvasElement, fallback: string): string {
  return getComputedStyle(canvas).color || fallback;
}
