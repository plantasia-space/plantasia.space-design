// The entangled-world DNA figures: the six drawings that represent a world's
// geography, flora, fauna, society, history and the world itself.
//
// Framework-agnostic — NO React, NO "use client" — so an animation loop, a Node
// script or a server component can build and draw a figure without a client
// boundary. Its own `plantasia.space-design/dna` entry, like `./breakpoints` and
// `./theme`. The React components that wrap these live in
// `plantasia.space-design/react/dna`.
//
// TWO LEVELS, ONE PACKAGE:
//   - `build*Figure(params)` — the expensive, one-time pass. Pure, deterministic.
//   - `drawSegments(canvas, segs, bounds, opts)` — the cheap per-frame pass.
// The world figure splits further: `buildWorldFigure` does the camera-independent
// slerp/warp once and `projectWorldFigure` rotates it per frame.
//
// DETERMINISM IS THE CONTRACT. Nothing here is random: every input is authored data
// and the RNG is seeded, so the same inputs produce the same figure in any app.
// That is what makes a released world's drawings reproducible from its release
// rather than only inside the form that authored them. Do not change the geometry,
// the seeds, or the draw arithmetic without re-releasing every affected world — the
// figures are already on cards.

export {
  mulberry32,
  hashStringToSeed,
  seedFromParts,
  generateString,
  type Weighted,
  type Rule,
  type Rules,
  type Interpreter,
  type ModelKind,
  type ModelSpec,
} from "./core";

export {
  Turtle2DInterpreter,
  type TurtleCfg,
  type Seg,
  type Bounds,
} from "./turtle2d";

export { registry, runModel, type Registry } from "./registry";

export {
  drawSegments,
  fitToCanvas,
  borderStroke,
  borderStrokeRaw,
  foregroundStroke,
  textStroke,
  type DrawOptions,
  type FitTransform,
} from "./draw";

export {
  buildWorldFigure,
  projectWorldFigure,
  worldFigure,
  worldSeed,
  worldCells,
  type WorldFigure,
  type WorldFigureParams,
  type WorldPlanetMetrics,
} from "./world";

export {
  buildFloraFigure,
  deriveFloraConfig,
  floraSeed,
  floraIterations,
  type FloraConfig,
  type FloraFigureParams,
} from "./flora";

export {
  buildGeographyFigure,
  deriveGeographyConfig,
  geographySeed,
  type GeographyConfig,
  type GeographyFigureParams,
} from "./geography";

export {
  buildFaunaFigure,
  deriveFaunaConfig,
  faunaSeed,
  type FaunaConfig,
  type FaunaFigureParams,
} from "./fauna";

export {
  buildSocietyFigure,
  deriveSocietyConfig,
  transformFigure,
  societySeed,
  type SocietyConfig,
  type SocietyFigureParams,
} from "./society";

export {
  buildHistoryFigure,
  deriveHistoryConfig,
  historySeed,
  type HistoryConfig,
  type HistoryFigureParams,
  type HistoryPattern,
} from "./history";

export {
  deriveElementColor,
  type ElementColor,
  type StyleMatrix,
} from "./element-color";

export {
  dnaInputsFromRelease,
  planetMetricsFromAstronomicalBody,
  figureSectionForNarration,
  DNA_FIGURE_SECTIONS,
  type DnaFigureSection,
  type DnaReleaseInputs,
  type WorldReleaseLike,
} from "./release";
