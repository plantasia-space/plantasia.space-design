// The history figure: a Sierpinski gasket or its arrowhead curve, at 60°. The world's
// age picks the pattern and the depth; the founding event and the major conflict turn
// the figure and can deepen it.

import { hashStringToSeed } from "./core";
import { runModel } from "./registry";
import type { Bounds, Seg } from "./turtle2d";

export type HistoryPattern = "sierpinski" | "arrowhead";

export type HistoryFigureParams = {
  age?: string;
  foundingEvent?: string;
  majorConflict?: string;
  /** Forces the pattern instead of deriving it from `age`. */
  pattern?: HistoryPattern;
  /** m/s^2 */
  gravity?: number;
  seed?: number | string;
  worldId?: string;
};

export type HistoryConfig = {
  angle: number;
  startAngle: number;
  baseStep: number;
  lengthDecay: number;
  axiom: string;
  rules: Record<string, string>;
  iterations: number;
  pattern: HistoryPattern;
};

export function deriveHistoryConfig(
  age?: string,
  foundingEvent?: string,
  majorConflict?: string,
  gravity = 9.81,
  overridePattern?: HistoryPattern
): HistoryConfig {
  const angle = 60;
  let startAngle = 0;
  let iterations = 5;

  let pattern: HistoryPattern | undefined = overridePattern;
  if (!pattern) {
    if (age === "ancient" || age === "primordial") pattern = "sierpinski";
    else if (age === "reborn" || age === "young") pattern = "arrowhead";
    else if (age === "dying") pattern = "sierpinski";
    else pattern = "arrowhead";
  }

  switch (age) {
    case "young":
      iterations = 4;
      break;
    case "ancient":
      iterations = 6;
      break;
    case "primordial":
      iterations = 7;
      break;
    case "dying":
      iterations = 4;
      break;
    case "reborn":
      iterations = 5;
      startAngle += 30;
      break;
  }

  if (foundingEvent) {
    if (foundingEvent.includes("convergence") || foundingEvent.includes("harmonious"))
      startAngle += 60;
    if (foundingEvent.includes("renaissance") || foundingEvent.includes("creative"))
      iterations = Math.min(7, iterations + 1);
    if (foundingEvent.includes("expansion") || foundingEvent.includes("awakening"))
      startAngle += 120;
    if (foundingEvent.includes("symbiotic")) startAngle += 30;
    if (foundingEvent.includes("enlightenment")) iterations = Math.min(7, iterations + 1);
  }

  if (majorConflict) {
    if (majorConflict.includes("philosophical")) startAngle += 180;
    if (majorConflict.includes("resource")) startAngle += 60;
    if (majorConflict.includes("creative")) startAngle -= 60;
    if (majorConflict.includes("evolutionary")) iterations = Math.min(7, iterations + 1);
    if (majorConflict.includes("environmental")) pattern = "sierpinski";
    if (majorConflict.includes("integration")) pattern = "arrowhead";
  }

  if (gravity > 11) startAngle = (startAngle + 60) % 360;

  const axiom = "X";
  const rules: Record<string, string> =
    pattern === "sierpinski"
      ? { F: "FF", X: "--FXF++FXF++FXF--" }
      : { X: "YF+XF+Y", Y: "XF-YF-X" };

  return {
    angle,
    startAngle: ((startAngle % 360) + 360) % 360,
    baseStep: 5,
    lengthDecay: 1,
    axiom,
    rules,
    iterations,
    pattern,
  };
}

/** The seed depends on the DERIVED pattern, so the config must be built first. */
export function historySeed(params: HistoryFigureParams, cfg: HistoryConfig): number {
  const { age, foundingEvent, majorConflict, gravity = 9.81, seed } = params;
  if (typeof seed === "number") return seed >>> 0;
  const key =
    typeof seed === "string" && seed.length
      ? seed
      : JSON.stringify({
          a: age || "",
          f: foundingEvent || "",
          m: majorConflict || "",
          p: cfg.pattern,
          g: Math.round(gravity * 100),
        });
  return hashStringToSeed(key);
}

/** The one-time build: expand the gasket and walk the turtle. */
export function buildHistoryFigure(params: HistoryFigureParams): { segs: Seg[]; bounds: Bounds } {
  const gravity = params.gravity ?? 9.81;
  const cfg = deriveHistoryConfig(
    params.age,
    params.foundingEvent,
    params.majorConflict,
    gravity,
    params.pattern
  );
  const seedKey = `${historySeed(params, cfg)}`;
  const worldId = params.worldId;

  const res = runModel(
    "square",
    { ...cfg, step: cfg.baseStep, rules: cfg.rules, worldId },
    cfg.iterations,
    seedKey
  ) as { segs: Seg[]; bounds: Bounds };

  if (!res?.segs?.length) {
    // A rule set can expand to nothing drawable; fall back to a shallow arrowhead.
    const fb = deriveHistoryConfig("young", "awakening", "integration", gravity, "arrowhead");
    return runModel(
      "square",
      { ...fb, step: fb.baseStep, rules: fb.rules, worldId },
      Math.max(3, fb.iterations - 2),
      `${seedKey}:fb`
    ) as { segs: Seg[]; bounds: Bounds };
  }
  return res;
}
