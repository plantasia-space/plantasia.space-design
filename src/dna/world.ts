// The world figure: a sphere of cleavage cells wired by k-nearest neighbours and
// drawn as great-circle arcs, warped by the planet's rotation frequency and gravity.
//
// This is the one figure with a real camera, so it is the one that gains most from
// splitting the passes. The original baked the camera rotation into the geometry
// build — `rotate3` ran inside the slerp loop, so nudging the view re-ran every
// slerp and every warp. Here `buildWorldFigure` does the expensive, camera-independent
// work once (slerp + warp into 3D points) and `projectWorldFigure` does the cheap
// per-frame work (rotate + project + bounds).
//
// Measured on one figure at cleavage stage 6 (64 points, 198 edges, 5940 segments):
// rebuilding as the original did, 4.39ms; projecting an already-built figure, 0.55ms.
//
// The arithmetic — including the order of the min/max bounds accumulation and the
// per-edge `prev` reset — is preserved exactly. These figures are already released
// and on cards; the same inputs must keep producing the same pixels.

import { hashStringToSeed } from "./core";
import type { Bounds, Seg } from "./turtle2d";

/** Earth references used to normalise the planet metrics. */
const G_EARTH = 9.80665;
const F_EARTH_CPD = 1 / 365.25;

export type WorldPlanetMetrics = {
  period?: number;
  radius?: number;
  mass?: number;
  a?: number;
  frequency_cpd?: number;
  gravity_ms2?: number;
  cosmic_simple_mean?: number;
  /** camelCase aliases, accepted because release payloads use them. */
  frequencyCpd?: number;
  gravityMs2?: number;
};

export type WorldFigureParams = {
  /** 0..6; the cell count is 2^stage. */
  cleavageStage?: number;
  seed?: number | string;
  worldId?: string;
  planetMetrics?: WorldPlanetMetrics;
};

/** A built world figure: camera-independent 3D samples plus the camera derived from its inputs. */
export type WorldFigure = {
  /** Warped unit-sphere samples, flat xyz triples, grouped by edge. */
  points: Float64Array;
  edgeCount: number;
  /** Samples per edge (`steps + 1`). */
  samplesPerEdge: number;
  /** The camera the figure's own inputs imply. `projectWorldFigure` uses it by default. */
  yaw: number;
  pitch: number;
};

/** Roughly-even points on a sphere (Fibonacci lattice). */
function fibonacciSphere(n: number) {
  const pts: Array<[number, number, number]> = [];
  const phi = (1 + Math.sqrt(5)) / 2;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const z = 1 - 2 * t;
    const r = Math.max(0, Math.sqrt(1 - z * z));
    const theta = (2 * Math.PI * i) / phi;
    pts.push([r * Math.cos(theta), r * Math.sin(theta), z]);
  }
  return pts;
}

/** Spherical linear interpolation on the unit sphere. */
function slerp(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const ax = a[0],
    ay = a[1],
    az = a[2];
  const bx = b[0],
    by = b[1],
    bz = b[2];
  const dot = Math.max(-1, Math.min(1, ax * bx + ay * by + az * bz));
  const omega = Math.acos(dot);
  if (omega < 1e-6) return [ax, ay, az];
  const sinO = Math.sin(omega);
  const s1 = Math.sin((1 - t) * omega) / sinO;
  const s2 = Math.sin(t * omega) / sinO;
  return [s1 * ax + s2 * bx, s1 * ay + s2 * by, s1 * az + s2 * bz];
}

/** Undirected k-NN edges. n is small, so O(n^2) is fine. */
function buildKnnEdges(pts: Array<[number, number, number]>, k = 3) {
  const edges = new Set<string>();
  const idxPairs: Array<[number, number]> = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const di: Array<[number, number]> = [];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const dx = pts[i][0] - pts[j][0];
      const dy = pts[i][1] - pts[j][1];
      const dz = pts[i][2] - pts[j][2];
      di.push([dx * dx + dy * dy + dz * dz, j]);
    }
    di.sort((a, b) => a[0] - b[0]);
    for (let m = 0; m < Math.min(k, di.length); m++) {
      const j = di[m][1];
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = `${a}-${b}`;
      if (!edges.has(key)) {
        edges.add(key);
        idxPairs.push([a, b]);
      }
    }
  }
  return idxPairs;
}

/** Cells at a cleavage stage: 2^stage, clamped to 0..6. */
export function worldCells(cleavageStage = 6): number {
  return Math.pow(2, Math.max(0, Math.min(6, Math.floor(cleavageStage))));
}

/** The figure's numeric seed, from an explicit seed or from the world identity. */
export function worldSeed({ cleavageStage = 6, seed, worldId }: WorldFigureParams): number {
  if (typeof seed === "number") return seed >>> 0;
  const key =
    typeof seed === "string" && seed.length
      ? seed
      : JSON.stringify({ c: worldCells(cleavageStage), w: worldId || "" });
  return hashStringToSeed(key);
}

/**
 * The one-time pass: slerp every edge into samples and warp them into 3D.
 * Camera-independent — the result can be re-projected every frame for free.
 */
export function buildWorldFigure(params: WorldFigureParams): WorldFigure {
  const { cleavageStage = 6, planetMetrics } = params;
  const cells = worldCells(cleavageStage);
  const numericSeed = worldSeed(params);

  // Both spellings are accepted: the form stores snake_case, releases carry camelCase.
  const freqValue = planetMetrics?.frequency_cpd ?? planetMetrics?.frequencyCpd;
  const gravValue = planetMetrics?.gravity_ms2 ?? planetMetrics?.gravityMs2;

  const fRelRaw = freqValue != null && freqValue > 0 ? freqValue / F_EARTH_CPD : 1;
  const gRelRaw = gravValue != null && gravValue > 0 ? gravValue / G_EARTH : 1;

  // Log-normalised into [0..1] so the variation stays expressive but bounded.
  const fNorm = Math.min(1.75, Math.log10(1 + Math.max(0, fRelRaw))) / 1.75;
  const gNorm = Math.min(1.5, Math.log2(1 + Math.max(0, gRelRaw))) / 1.5;

  const yaw = (numericSeed % 360) + fNorm * 120;
  const pitch = (Math.floor(numericSeed / 7) % 60) - 30 + (gNorm - 0.5) * -60;

  const pts = fibonacciSphere(cells);
  const k = Math.max(2, Math.min(10, Math.round(2 + gNorm * 8)));
  const edges = buildKnnEdges(pts, k);
  // Denser sampling for higher-frequency planets.
  const steps = Math.max(12, Math.min(48, Math.round(12 + fNorm * 24)));

  // Ellipsoidal + ripple warp, so morphology differs visibly between worlds.
  const scaleZ = Math.max(0.4, Math.min(1.2, 1 - 0.5 * fNorm));
  const scaleR = Math.max(0.6, Math.min(1.4, 1 + 0.6 * (gNorm - 0.5)));
  const phase = ((numericSeed % 360) * Math.PI) / 180;
  const m = 3 + Math.round(fNorm * 4);
  const amp = 0.18 * fNorm;

  const samplesPerEdge = steps + 1;
  const points = new Float64Array(edges.length * samplesPerEdge * 3);

  let w = 0;
  for (const [i, j] of edges) {
    const a = pts[i];
    const b = pts[j];
    for (let s = 0; s <= steps; s++) {
      const p = slerp(a, b, s / steps);
      // Warp inline: same expression as the original `warp` closure.
      const phi = Math.atan2(p[1], p[0]);
      const ripple = 1 + amp * Math.sin(m * phi + phase) * (1 - p[2] * p[2]);
      points[w++] = p[0] * scaleR * ripple;
      points[w++] = p[1] * scaleR * ripple;
      points[w++] = p[2] * scaleZ;
    }
  }

  return { points, edgeCount: edges.length, samplesPerEdge, yaw, pitch };
}

/**
 * The per-frame pass: rotate the built samples by the camera and project to 2D.
 * Allocates only the output; pass `yaw`/`pitch` to move the camera without rebuilding.
 */
export function projectWorldFigure(
  figure: WorldFigure,
  yawDeg = figure.yaw,
  pitchDeg = figure.pitch
): { segs: Seg[]; bounds: Bounds } {
  const { points, edgeCount, samplesPerEdge } = figure;

  // Hoisted out of the sample loop — the original recomputed these per point.
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch);

  const segs: Seg[] = [];
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  let r = 0;
  for (let e = 0; e < edgeCount; e++) {
    let px = 0,
      py = 0,
      has = false;
    for (let s = 0; s < samplesPerEdge; s++) {
      const x = points[r++],
        y = points[r++],
        z = points[r++];
      // Yaw around Z (screen up), then pitch around X — a simple camera feel.
      const xr = cy * x - sy * y;
      const yr = sy * x + cy * y;
      const x2 = xr;
      const y2 = cp * yr - sp * z;
      if (x2 < minX) minX = x2;
      if (y2 < minY) minY = y2;
      if (x2 > maxX) maxX = x2;
      if (y2 > maxY) maxY = y2;
      if (has) segs.push([px, py, x2, y2]);
      px = x2;
      py = y2;
      has = true;
    }
  }

  return { segs, bounds: { minX, minY, maxX, maxY } };
}

/** Build and project in one call — the default view of a world figure. */
export function worldFigure(params: WorldFigureParams): { segs: Seg[]; bounds: Bounds } {
  return projectWorldFigure(buildWorldFigure(params));
}
