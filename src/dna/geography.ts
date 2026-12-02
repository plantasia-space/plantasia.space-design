// The geography figure: a space-filling Hilbert curve whose depth and orientation
// come from how wet or arid the world's biomes are. A wet world with a coastal or
// estuarine marine biome switches to a denser rule set.

import { hashStringToSeed } from "./core";
import { runModel } from "./registry";
import type { Bounds, Seg } from "./turtle2d";

export type GeographyFigureParams = {
  terrestrial?: string[];
  freshwater?: string[];
  marine?: string[];
  /** m/s^2 */
  gravity?: number;
  seed?: number | string;
  worldId?: string;
};

export type GeographyConfig = {
  angle: number;
  startAngle: number;
  baseStep: number;
  lengthDecay: number;
  axiom: string;
  rules: Record<string, string>;
  iterations: number;
};

const WET_BIOMES = new Set([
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

const ARID_BIOMES = new Set([
  "Desert",
  "Savanna / Tropical Grassland",
  "Mediterranean / Chaparral / Shrubland",
]);

function classifyWetness(terrestrial: string[], freshwater: string[], marine: string[]) {
  let wet = 0;
  let arid = 0;
  for (const b of terrestrial) {
    if (WET_BIOMES.has(b)) wet++;
    if (ARID_BIOMES.has(b)) arid++;
  }
  wet += freshwater.length;
  if (
    marine.includes("Coral Reefs") ||
    marine.includes("Coastal / Neritic Zone") ||
    marine.includes("Estuaries")
  )
    wet++;
  return { wet, arid };
}

export function deriveGeographyConfig(
  terrestrial: string[] = [],
  freshwater: string[] = [],
  marine: string[] = [],
  gravity = 9.81
): GeographyConfig {
  const { wet, arid } = classifyWetness(terrestrial, freshwater, marine);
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
    rules = {
      L: "XFYFX+F+YFXFY-F-XFYFX",
      Y: "YFXFY-F-XFYFX+F+YFXFY",
    };
    axiom = "L";
  }

  return { angle, startAngle, baseStep: 5, lengthDecay: 1, axiom, rules, iterations };
}

export function geographySeed({
  terrestrial = [],
  freshwater = [],
  marine = [],
  gravity = 9.81,
  seed,
}: GeographyFigureParams): number {
  if (typeof seed === "number") return seed >>> 0;
  const key =
    typeof seed === "string" && seed.length
      ? seed
      : JSON.stringify({
          t: [...terrestrial].sort(),
          f: [...freshwater].sort(),
          m: [...marine].sort(),
          g: Math.round(gravity * 100),
        });
  return hashStringToSeed(key);
}

/** The one-time build: expand the curve and walk the turtle. */
export function buildGeographyFigure(params: GeographyFigureParams): {
  segs: Seg[];
  bounds: Bounds;
} {
  const cfg = deriveGeographyConfig(
    params.terrestrial,
    params.freshwater,
    params.marine,
    params.gravity ?? 9.81
  );
  const seedKey = `${geographySeed(params)}`;
  return runModel(
    "hilbert",
    { ...cfg, worldId: params.worldId },
    cfg.iterations ?? 5,
    seedKey
  ) as { segs: Seg[]; bounds: Bounds };
}
