// REFERENCE IMPLEMENTATION — do not "improve" this file.
//
// This is the entangled-world DNA geometry exactly as it was written in the app that
// authored every world figure now on a card. It exists so the package's version can be
// proved to produce the same numbers, down to the double.
//
// Only the parts that were RESTRUCTURED during the move are copied here:
//   - the world figure, which used to bake the camera rotation into the geometry build
//   - the five per-section config derivations and their seed keys, which were retyped
// The engine itself (seeded RNG, L-system expansion, turtle) was moved byte-for-byte,
// so this file imports the package's copy rather than duplicating it.

import { hashStringToSeed } from "../../src/dna/core";
import { runModel } from "../../src/dna/registry";

const G_EARTH = 9.80665;
const F_EARTH_CPD = 1 / 365.25;

// ── world ────────────────────────────────────────────────────────────────────

function fibonacciSphere(n: number) {
  const pts: Array<[number, number, number]> = [];
  const phi = (1 + Math.sqrt(5)) / 2;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const z = 1 - 2 * t;
    const r = Math.max(0, Math.sqrt(1 - z * z));
    const theta = (2 * Math.PI * i) / phi;
    const x = r * Math.cos(theta);
    const y = r * Math.sin(theta);
    pts.push([x, y, z]);
  }
  return pts;
}

function rotate3(
  [x, y, z]: [number, number, number],
  yawDeg: number,
  pitchDeg: number
): [number, number, number] {
  const yaw = (yawDeg * Math.PI) / 180;
  const pitch = (pitchDeg * Math.PI) / 180;
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  const cp = Math.cos(pitch),
    sp = Math.sin(pitch);
  const xr = cy * x - sy * y;
  const yr = sy * x + cy * y;
  const zr = z;
  const x2 = xr;
  const y2 = cp * yr - sp * zr;
  const z2 = sp * yr + cp * zr;
  return [x2, y2, z2];
}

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

function makeGreatCircleSegs(
  pts: Array<[number, number, number]>,
  edges: Array<[number, number]>,
  yaw: number,
  pitch: number,
  steps = 16,
  warp?: (p: [number, number, number]) => [number, number, number]
) {
  const segs: Array<[number, number, number, number]> = [];
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;

  for (const [i, j] of edges) {
    const a = pts[i];
    const b = pts[j];
    let prev: [number, number] | null = null;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const p = slerp(a, b, t);
      const pw = warp ? warp(p) : p;
      const r = rotate3(pw, yaw, pitch);
      const x = r[0];
      const y = r[1];
      if (x < minX) minX = x;
      if (y < minY) minY = y;
      if (x > maxX) maxX = x;
      if (y > maxY) maxY = y;
      if (prev) segs.push([prev[0], prev[1], x, y]);
      prev = [x, y];
    }
  }

  return { segs, bounds: { minX, minY, maxX, maxY } };
}

export type RefWorldParams = {
  cleavageStage?: number;
  seed?: number | string;
  worldId?: string;
  planetMetrics?: Record<string, number | undefined>;
};

export function refWorldFigure({
  cleavageStage = 6,
  seed,
  worldId,
  planetMetrics,
}: RefWorldParams) {
  const cells = Math.pow(2, Math.max(0, Math.min(6, Math.floor(cleavageStage))));

  const numericSeed = (() => {
    if (typeof seed === "number") return seed >>> 0;
    const key =
      typeof seed === "string" && seed.length
        ? seed
        : JSON.stringify({ c: cells, w: worldId || "" });
    return hashStringToSeed(key);
  })();

  const freqValue = planetMetrics?.frequency_cpd ?? planetMetrics?.frequencyCpd;
  const gravValue = planetMetrics?.gravity_ms2 ?? planetMetrics?.gravityMs2;

  const fRelRaw = freqValue != null && freqValue > 0 ? freqValue / F_EARTH_CPD : 1;
  const gRelRaw = gravValue != null && gravValue > 0 ? gravValue / G_EARTH : 1;

  const fNorm = Math.min(1.75, Math.log10(1 + Math.max(0, fRelRaw))) / 1.75;
  const gNorm = Math.min(1.5, Math.log2(1 + Math.max(0, gRelRaw))) / 1.5;

  const yaw = (numericSeed % 360) + fNorm * 120;
  const pitch = (Math.floor(numericSeed / 7) % 60) - 30 + (gNorm - 0.5) * -60;

  const pts = fibonacciSphere(cells);
  const k = Math.max(2, Math.min(10, Math.round(2 + gNorm * 8)));
  const edges = buildKnnEdges(pts, k);
  const steps = Math.max(12, Math.min(48, Math.round(12 + fNorm * 24)));

  const scaleZ = Math.max(0.4, Math.min(1.2, 1 - 0.5 * fNorm));
  const scaleR = Math.max(0.6, Math.min(1.4, 1 + 0.6 * (gNorm - 0.5)));
  const phase = ((numericSeed % 360) * Math.PI) / 180;
  const m = 3 + Math.round(fNorm * 4);
  const amp = 0.18 * fNorm;
  const warp = (p: [number, number, number]): [number, number, number] => {
    const [x, y, z] = p;
    const phi = Math.atan2(y, x);
    const ripple = 1 + amp * Math.sin(m * phi + phase) * (1 - z * z);
    return [x * scaleR * ripple, y * scaleR * ripple, z * scaleZ];
  };

  return makeGreatCircleSegs(pts, edges, yaw, pitch, steps, warp);
}

// ── flora ────────────────────────────────────────────────────────────────────

function refFloraCfg(types: string[] = [], culturalValue?: string) {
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

export function refFloraFigure(p: {
  abundance: number;
  types?: string[];
  culturalValue?: string;
  seed?: number | string;
  gravity?: number;
  worldId?: string;
}) {
  const { abundance, types = [], culturalValue, seed, gravity = 9.81, worldId } = p;
  const cfg = refFloraCfg(types, culturalValue);
  const numericSeed =
    typeof seed === "number"
      ? seed >>> 0
      : hashStringToSeed(
          typeof seed === "string" && seed.length
            ? seed
            : JSON.stringify({
                a: Math.round(abundance),
                t: [...types].sort(),
                c: culturalValue || "",
                g: Math.round(gravity * 100),
              })
        );
  const a = Math.max(1, Math.min(5, Math.round(abundance)));
  const iterations = Math.min(7, 2 + a + (cfg.iterBonus || 0));
  return runModel("flora", { ...cfg, worldId }, iterations, `${numericSeed}`) as any;
}

// ── geography ────────────────────────────────────────────────────────────────

function refGeographyCfg(
  terrestrial: string[] = [],
  freshwater: string[] = [],
  marine: string[] = [],
  gravity = 9.81
) {
  const wetList = new Set([
    "Tropical Rainforest",
    "Temperate Forest",
    "Taiga / Boreal Forest",
    "Wetlands",
    "Lakes",
    "Rivers",
    "Mangrove Forests",
    "Coral Reefs",
    "Estuaries",
    "Salt Marshes",
  ]);
  const aridList = new Set([
    "Desert",
    "Savanna / Tropical Grassland",
    "Mediterranean / Chaparral / Shrubland",
  ]);
  let wet = 0;
  let arid = 0;
  for (const b of terrestrial) {
    if (wetList.has(b)) wet++;
    if (aridList.has(b)) arid++;
  }
  wet += freshwater.length;
  if (
    marine.includes("Coral Reefs") ||
    marine.includes("Coastal / Neritic Zone") ||
    marine.includes("Estuaries")
  )
    wet++;

  const angle = 90;
  let iterations = 4;
  let axiom = "L";
  let rules: Record<string, string> = { L: "+RF-LFL-FR+", R: "-LF+RFR+FL-" };
  let startAngle = 0;

  if (wet > arid) iterations = 5;
  if (arid > wet) {
    iterations = 3;
    startAngle = 90;
  }
  if (gravity > 11) startAngle = (startAngle + 90) % 360;

  const marineWet = marine.includes("Coastal / Neritic Zone") || marine.includes("Estuaries");
  if (wet - arid >= 2 && marineWet) {
    rules = { L: "XFYFX+F+YFXFY-F-XFYFX", Y: "YFXFY-F-XFYFX+F+YFXFY" };
    axiom = "L";
  }
  return { angle, startAngle, baseStep: 5, lengthDecay: 1, axiom, rules, iterations };
}

export function refGeographyFigure(p: {
  terrestrial?: string[];
  freshwater?: string[];
  marine?: string[];
  gravity?: number;
  seed?: number | string;
  worldId?: string;
}) {
  const { terrestrial = [], freshwater = [], marine = [], gravity = 9.81, seed, worldId } = p;
  const cfg = refGeographyCfg(terrestrial, freshwater, marine, gravity);
  const numericSeed =
    typeof seed === "number"
      ? seed >>> 0
      : hashStringToSeed(
          typeof seed === "string" && seed.length
            ? seed
            : JSON.stringify({
                t: [...terrestrial].sort(),
                f: [...freshwater].sort(),
                m: [...marine].sort(),
                g: Math.round(gravity * 100),
              })
        );
  return runModel(
    "hilbert",
    { ...cfg, worldId },
    cfg.iterations ?? 5,
    `${numericSeed}`
  ) as any;
}

// ── fauna ────────────────────────────────────────────────────────────────────

function refFaunaCfg(
  diversity: number,
  intelligence?: string,
  relationship?: string,
  gravity = 9.81
) {
  const d = Math.max(1, Math.min(5, Math.round(diversity)));
  let iterations = Math.min(9, 5 + d);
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
  if (intelligence === "advanced" || intelligence === "sentient" || intelligence === "collective") {
    iterations = Math.min(9, iterations + 1);
  }
  if (gravity > 11) startAngle = (startAngle + 90) % 360;
  if (gravity < 8) startAngle = (startAngle + 270) % 360;

  return { angle, startAngle, baseStep: 5, lengthDecay: 1, axiom, rules, iterations };
}

export function refFaunaFigure(p: {
  diversity: number;
  intelligence?: string;
  relationship?: string;
  gravity?: number;
  seed?: number | string;
  worldId?: string;
}) {
  const { diversity, intelligence, relationship, gravity = 9.81, seed, worldId } = p;
  const cfg = refFaunaCfg(diversity, intelligence, relationship, gravity);
  const numericSeed =
    typeof seed === "number"
      ? seed >>> 0
      : hashStringToSeed(
          typeof seed === "string" && seed.length
            ? seed
            : JSON.stringify({
                d: Math.round(diversity),
                i: intelligence || "",
                r: relationship || "",
                g: Math.round(gravity * 100),
              })
        );
  return runModel("dragon", { ...cfg, worldId }, cfg.iterations, `${numericSeed}`) as any;
}

// ── society ──────────────────────────────────────────────────────────────────

function refSocietyCfg(
  civilization?: string,
  beliefs?: string,
  techLevel?: string,
  energy?: string,
  gravity = 9.81
) {
  let angle = 90;
  let startAngle = 0;
  let iterations = 5;
  let axiom = "X";
  let rules: Record<string, string> = { X: "XF-F+F-XF+F+XF-F+F-X", F: "F" };
  let rotateDeg = 0;
  let dxPct = 0;
  let dyPct = 0;

  switch (energy) {
    case "organic":
      angle = 60;
      axiom = "F";
      rules = { F: "F-F+F+FFF-F-F+F" };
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

function refTransform(
  output: {
    segs: Array<[number, number, number, number]>;
    bounds: { minX: number; minY: number; maxX: number; maxY: number };
  },
  rotateDeg = 0,
  dxPct = 0,
  dyPct = 0
) {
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
  const tSegs: Array<[number, number, number, number]> = [];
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

export function refSocietyFigure(p: {
  civilization?: string;
  beliefs?: string;
  techLevel?: string;
  energy?: string;
  gravity?: number;
  seed?: number | string;
  worldId?: string;
}) {
  const { civilization, beliefs, techLevel, energy, gravity = 9.81, seed, worldId } = p;
  const cfg = refSocietyCfg(civilization, beliefs, techLevel, energy, gravity);
  const numericSeed =
    typeof seed === "number"
      ? seed >>> 0
      : hashStringToSeed(
          typeof seed === "string" && seed.length
            ? seed
            : JSON.stringify({
                c: civilization || "",
                b: beliefs || "",
                t: techLevel || "",
                e: energy || "",
                g: Math.round(gravity * 100),
              })
        );
  const seedKey = `${numericSeed}`;
  const res = runModel(
    "square",
    { ...cfg, step: cfg.baseStep, rules: cfg.rules, worldId },
    cfg.iterations,
    seedKey
  ) as any;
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
      ) as any);
  return refTransform(base, cfg.rotateDeg, cfg.dxPct, cfg.dyPct);
}

// ── history ──────────────────────────────────────────────────────────────────

function refHistoryCfg(
  age?: string,
  foundingEvent?: string,
  majorConflict?: string,
  gravity = 9.81,
  overridePattern?: "sierpinski" | "arrowhead"
) {
  const angle = 60;
  let startAngle = 0;
  let iterations = 5;

  let pattern: "sierpinski" | "arrowhead" | undefined = overridePattern;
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
  let rules: Record<string, string>;
  if (pattern === "sierpinski") {
    rules = { F: "FF", X: "--FXF++FXF++FXF--" };
  } else {
    rules = { X: "YF+XF+Y", Y: "XF-YF-X" };
  }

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

export function refHistoryFigure(p: {
  age?: string;
  foundingEvent?: string;
  majorConflict?: string;
  pattern?: "sierpinski" | "arrowhead";
  gravity?: number;
  seed?: number | string;
  worldId?: string;
}) {
  const { age, foundingEvent, majorConflict, pattern, gravity = 9.81, seed, worldId } = p;
  const cfg = refHistoryCfg(age, foundingEvent, majorConflict, gravity, pattern);
  const numericSeed =
    typeof seed === "number"
      ? seed >>> 0
      : hashStringToSeed(
          typeof seed === "string" && seed.length
            ? seed
            : JSON.stringify({
                a: age || "",
                f: foundingEvent || "",
                m: majorConflict || "",
                p: cfg.pattern,
                g: Math.round(gravity * 100),
              })
        );
  const seedKey = `${numericSeed}`;
  const res = runModel(
    "square",
    { ...cfg, step: cfg.baseStep, rules: cfg.rules, worldId },
    cfg.iterations,
    seedKey
  ) as any;
  if (!res?.segs?.length) {
    const fb = refHistoryCfg("young", "awakening", "integration", gravity, "arrowhead");
    return runModel(
      "square",
      { ...fb, step: fb.baseStep, rules: fb.rules, worldId },
      Math.max(3, fb.iterations - 2),
      `${seedKey}:fb`
    ) as any;
  }
  return res;
}
