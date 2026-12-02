// The fauna figure: a Heighway dragon curve. Diversity sets the recursion depth,
// intelligence adds one more fold, and the relationship to the world (plus gravity)
// turns the whole figure.

import { hashStringToSeed } from "./core";
import { runModel } from "./registry";
import type { Bounds, Seg } from "./turtle2d";

export type FaunaFigureParams = {
  /**
   * 1..5. Optional for the same reason flora's abundance is: `parseBlock` yields `{}` for an older
   * or malformed elementals block, and a required `number` here only hid that from the compiler.
   */
  diversity?: number;
  intelligence?: string;
  relationship?: string;
  /** m/s^2 */
  gravity?: number;
  seed?: number | string;
  worldId?: string;
};

export type FaunaConfig = {
  angle: number;
  startAngle: number;
  baseStep: number;
  lengthDecay: number;
  axiom: string;
  rules: Record<string, string>;
  iterations: number;
};

export function deriveFaunaConfig(
  diversity: number | undefined,
  intelligence?: string,
  relationship?: string,
  gravity = 9.81
): FaunaConfig {
  // NaN passes straight through `Math.max(1, Math.min(5, …))`, so an absent diversity would reach
  // the dragon as NaN iterations and walk one segment to NaN,NaN. Zero iterations instead, and the
  // build below returns an explicitly empty figure — never a guessed depth for a world that did
  // not record one.
  const d = Number.isFinite(diversity)
    ? Math.max(1, Math.min(5, Math.round(diversity as number)))
    : 0;
  let iterations = d > 0 ? Math.min(9, 5 + d) : 0;
  const angle = 90;
  let startAngle = 0;
  const axiom = "FX";
  const rules: Record<string, string> = { X: "X+YF+", Y: "-FX-Y" };

  switch (relationship) {
    case "conflict":
      startAngle = 90;
      break;
    case "worship":
      startAngle = 180;
      break;
    case "symbiosis":
      startAngle = 45;
      break;
    case "domestication":
      startAngle = -45;
      break;
    default:
      startAngle = 0;
  }

  if (
    iterations > 0 &&
    (intelligence === "advanced" || intelligence === "sentient" || intelligence === "collective")
  ) {
    // Guarded, so intelligence cannot fold a figure that has no depth to fold: without a diversity
    // there is nothing to add one to.
    iterations = Math.min(9, iterations + 1);
  }

  if (gravity > 11) startAngle = (startAngle + 90) % 360;
  if (gravity < 8) startAngle = (startAngle + 270) % 360;

  return { angle, startAngle, baseStep: 5, lengthDecay: 1, axiom, rules, iterations };
}

export function faunaSeed({
  diversity,
  intelligence,
  relationship,
  gravity = 9.81,
  seed,
}: FaunaFigureParams): number {
  if (typeof seed === "number") return seed >>> 0;
  const key =
    typeof seed === "string" && seed.length
      ? seed
      : JSON.stringify({
          d: Math.round(diversity ?? 0),
          i: intelligence || "",
          r: relationship || "",
          g: Math.round(gravity * 100),
        });
  return hashStringToSeed(key);
}

/** The one-time build: expand the dragon curve and walk the turtle. */
export function buildFaunaFigure(params: FaunaFigureParams): { segs: Seg[]; bounds: Bounds } {
  const cfg = deriveFaunaConfig(
    params.diversity,
    params.intelligence,
    params.relationship,
    params.gravity ?? 9.81
  );
  // Explicitly nothing, rather than one segment walked to NaN,NaN.
  if (cfg.iterations <= 0) return { segs: [], bounds: { minX: 0, minY: 0, maxX: 0, maxY: 0 } };
  const seedKey = `${faunaSeed(params)}`;
  return runModel("dragon", { ...cfg, worldId: params.worldId }, cfg.iterations, seedKey) as {
    segs: Seg[];
    bounds: Bounds;
  };
}
