// The society figure: a square or Koch-quadratic lattice. The world's energy source
// picks the rule set, civilization adjusts density, beliefs and tech nudge the tilt.
// A small rotate/offset is applied to the built geometry so societies of the same
// energy still read as distinct.

import { hashStringToSeed } from "./core";
import { runModel } from "./registry";
import type { Bounds, Seg } from "./turtle2d";

export type SocietyFigureParams = {
  civilization?: string;
  beliefs?: string;
  techLevel?: string;
  energy?: string;
  /** m/s^2 */
  gravity?: number;
  seed?: number | string;
  worldId?: string;
};

export type SocietyConfig = {
  angle: number;
  startAngle: number;
  baseStep: number;
  lengthDecay: number;
  axiom: string;
  rules: Record<string, string>;
  iterations: number;
  rotateDeg: number;
  dxPct: number;
  dyPct: number;
};

export function deriveSocietyConfig(
  civilization?: string,
  beliefs?: string,
  techLevel?: string,
  energy?: string,
  gravity = 9.81
): SocietyConfig {
  let angle = 90;
  let startAngle = 0;
  let iterations = 5;
  let axiom = "X";
  let rules: Record<string, string> = { X: "XF-F+F-XF+F+XF-F+F-X", F: "F" };
  let rotateDeg = 0;
  let dxPct = 0;
  let dyPct = 0;

  // Energy drives the main pattern.
  switch (energy) {
    case "organic":
      angle = 60;
      axiom = "F";
      rules = { F: "F-F+F+FFF-F-F+F" }; // Quadratic Koch
      iterations = 4;
      rotateDeg = -6;
      dxPct = -0.04;
      dyPct = 0.02;
      break;
    case "renewable":
      angle = 60;
      axiom = "F";
      rules = { F: "F-F+F+FFF-F-F+F" };
      iterations = 5;
      rotateDeg = 4;
      dxPct = 0.03;
      dyPct = 0;
      break;
    case "fossil":
      angle = 90;
      iterations = 5;
      rotateDeg = 0;
      dxPct = -0.02;
      dyPct = 0;
      break;
    case "nuclear":
      angle = 45;
      iterations = 5;
      rotateDeg = 6;
      dxPct = 0.02;
      dyPct = 0;
      break;
    case "magical":
      angle = 60;
      startAngle = 30;
      iterations = 5;
      rotateDeg = 12;
      dxPct = 0.02;
      dyPct = -0.02;
      break;
    case "cosmic":
      angle = 90;
      startAngle = 90;
      iterations = 6;
      rotateDeg = 8;
      dxPct = 0.05;
      dyPct = -0.03;
      break;
    default:
      break;
  }

  if (
    civilization === "networked" ||
    civilization === "symbiotic" ||
    civilization === "cooperative"
  ) {
    iterations = Math.min(6, iterations + 1);
    dxPct += 0.02;
  }
  if (civilization === "nomadic") {
    iterations = Math.max(3, iterations - 1);
    dyPct += 0.03;
  }

  if (beliefs?.includes("universal")) rotateDeg += 3;
  if (beliefs?.includes("renewal")) rotateDeg -= 3;

  // Crystalline tilt applies only to the square rule set.
  if (rules.X && (techLevel?.includes("crystal") || techLevel?.includes("living"))) angle = 60;
  if (techLevel?.includes("crystal")) rotateDeg += 2;

  if (gravity > 11) rotateDeg += 5;

  return {
    angle,
    startAngle,
    baseStep: 5,
    lengthDecay: 1,
    axiom,
    rules,
    iterations,
    rotateDeg,
    dxPct,
    dyPct,
  };
}

/** Rotate about the figure's centre and offset, re-deriving bounds. Part of the build. */
export function transformFigure(
  output: { segs: Seg[]; bounds: Bounds },
  rotateDeg = 0,
  dxPct = 0,
  dyPct = 0
): { segs: Seg[]; bounds: Bounds } {
  const { segs, bounds } = output;
  if (!segs?.length) return output;
  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const w = Math.max(1, bounds.maxX - bounds.minX);
  const h = Math.max(1, bounds.maxY - bounds.minY);
  const dx = dxPct * w;
  const dy = dyPct * h;
  const rad = (rotateDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  const tSegs: Seg[] = [];
  for (const [x1, y1, x2, y2] of segs) {
    const rx1 = cos * (x1 - cx) - sin * (y1 - cy) + cx + dx;
    const ry1 = sin * (x1 - cx) + cos * (y1 - cy) + cy + dy;
    const rx2 = cos * (x2 - cx) - sin * (y2 - cy) + cx + dx;
    const ry2 = sin * (x2 - cx) + cos * (y2 - cy) + cy + dy;
    tSegs.push([rx1, ry1, rx2, ry2]);
    if (rx1 < minX) minX = rx1;
    if (ry1 < minY) minY = ry1;
    if (rx1 > maxX) maxX = rx1;
    if (ry1 > maxY) maxY = ry1;
    if (rx2 < minX) minX = rx2;
    if (ry2 < minY) minY = ry2;
    if (rx2 > maxX) maxX = rx2;
    if (ry2 > maxY) maxY = ry2;
  }
  return { segs: tSegs, bounds: { minX, minY, maxX, maxY } };
}

export function societySeed({
  civilization,
  beliefs,
  techLevel,
  energy,
  gravity = 9.81,
  seed,
}: SocietyFigureParams): number {
  if (typeof seed === "number") return seed >>> 0;
  const key =
    typeof seed === "string" && seed.length
      ? seed
      : JSON.stringify({
          c: civilization || "",
          b: beliefs || "",
          t: techLevel || "",
          e: energy || "",
          g: Math.round(gravity * 100),
        });
  return hashStringToSeed(key);
}

/** The one-time build: expand the lattice, walk the turtle, then rotate/offset. */
export function buildSocietyFigure(params: SocietyFigureParams): { segs: Seg[]; bounds: Bounds } {
  const cfg = deriveSocietyConfig(
    params.civilization,
    params.beliefs,
    params.techLevel,
    params.energy,
    params.gravity ?? 9.81
  );
  const seedKey = `${societySeed(params)}`;
  const worldId = params.worldId;

  const res = runModel(
    "square",
    { ...cfg, step: cfg.baseStep, rules: cfg.rules, worldId },
    cfg.iterations,
    seedKey
  ) as { segs: Seg[]; bounds: Bounds };

  // A rule set can expand to nothing drawable; fall back to the plain square.
  const base = res?.segs?.length
    ? res
    : (runModel(
        "square",
        {
          angle: 90,
          startAngle: 0,
          baseStep: 5,
          lengthDecay: 1,
          axiom: "X",
          rules: { X: "XF-F+F-XF+F+XF-F+F-X", F: "F" },
          step: 5,
          worldId,
        },
        3,
        `${seedKey}:fb`
      ) as { segs: Seg[]; bounds: Bounds });

  return transformFigure(base, cfg.rotateDeg, cfg.dxPct, cfg.dyPct);
}
