// The flora figure: a branching L-system plant. Abundance sets the recursion depth;
// plant types and cultural value bend the branch angle and the length decay.
//
// The expensive pass is `buildFloraFigure` (string expansion + turtle walk); the
// per-frame pass is `drawSegments` from ./draw, which only fits and strokes.

import { hashStringToSeed } from "./core";
import { runModel } from "./registry";
import type { Bounds, Seg } from "./turtle2d";

export type FloraFigureParams = {
  /**
   * 1..5. Optional because a release is not guaranteed to carry it: `parseBlock` yields `{}` for an
   * elementals block that is older or malformed, and typing this as a required `number` only moved
   * the problem past the compiler — `Math.round(undefined)` is NaN, the clamp below passes NaN
   * straight through, and the L-system expands zero times into a blank canvas with no error.
   */
  abundance?: number;
  types?: string[];
  culturalValue?: string;
  seed?: number | string;
  /** m/s^2 */
  gravity?: number;
  worldId?: string;
};

export type FloraConfig = {
  angle: number;
  lengthDecay: number;
  startAngle: number;
  axiom: string;
  iterBonus: number;
  baseStep: number;
};

/** Plant types and cultural value steer the branching. */
export function deriveFloraConfig(types: string[] = [], culturalValue?: string): FloraConfig {
  let angle = 25;
  let lengthDecay = 0.62;
  const startAngle = -90;
  const axiom = "X";
  let iterBonus = 0;
  const baseStep = 6;

  const has = (t: string) => types.includes(t);

  if (has("mechanical")) {
    angle = 60;
    lengthDecay = 0.8;
  }
  if (has("crystalline")) angle = 30;
  if (has("parasitic")) lengthDecay = 0.55;
  if (has("symbiotic")) angle = 22.5;

  switch (culturalValue) {
    case "industrial":
      angle = 60;
      lengthDecay = 0.8;
      break;
    case "decorative":
      angle = Math.max(angle, 30);
      break;
    case "spiritual":
      angle = 22.5;
      break;
    case "forbidden":
      angle = Math.min(angle, 20);
      break;
    case "sustenance":
      iterBonus += 1;
      break;
    case "medicine":
      lengthDecay = Math.min(lengthDecay, 0.62);
      break;
  }

  return { angle, lengthDecay, startAngle, axiom, iterBonus, baseStep };
}

export function floraSeed({
  abundance,
  types = [],
  culturalValue,
  seed,
  gravity = 9.81,
}: FloraFigureParams): number {
  if (typeof seed === "number") return seed >>> 0;
  const key =
    typeof seed === "string" && seed.length
      ? seed
      : JSON.stringify({
          a: Math.round(abundance ?? 0),
          t: [...types].sort(),
          c: culturalValue || "",
          g: Math.round(gravity * 100),
        });
  return hashStringToSeed(key);
}

export function floraIterations(abundance: number | undefined, cfg: FloraConfig): number {
  // NaN defeats the clamp — `Math.max(1, Math.min(5, NaN))` is NaN, not 1 — so it is checked before
  // the clamp rather than trusted to it. A world with no abundance is NOT drawn at a default: the
  // released image was made from live form values that did have one, so any number invented here
  // would be a figure claiming to be that world's. Zero iterations, and the caller sees no segments.
  if (!Number.isFinite(abundance)) return 0;
  const a = Math.max(1, Math.min(5, Math.round(abundance as number)));
  return Math.min(7, 2 + a + (cfg.iterBonus || 0));
}

/** The one-time build: expand the L-system and walk the turtle. */
export function buildFloraFigure(params: FloraFigureParams): { segs: Seg[]; bounds: Bounds } {
  const cfg = deriveFloraConfig(params.types, params.culturalValue);
  const iterations = floraIterations(params.abundance, cfg);
  // Explicitly nothing, rather than an axiom walked at a NaN step length. `bounds` is the turtle's
  // own start-of-walk state, so a caller that fits this gets the same no-op it would have got.
  if (iterations <= 0) return { segs: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };
  const seedKey = `${floraSeed(params)}`;
  return runModel("flora", { ...cfg, worldId: params.worldId }, iterations, seedKey) as {
    segs: Seg[];
    bounds: Bounds;
  };
}
