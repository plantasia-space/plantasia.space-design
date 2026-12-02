// The plant loaders and Orchidea's orbs, drawn on a canvas.
//
// Framework-agnostic — NO React, NO "use client" — so a plain-JS boot screen can mount a loader
// before any framework has loaded. Its own `plantasia.space-design/loaders` entry, like `./dna`.
// The React components (PlantLoader, TerminalLabel, BudOrb, StepOrb) are in
// `plantasia.space-design/react`.
//
// One standard for every figure: a thin line (`strokeWidth`), one loop (`GROW_PERIOD`), flat 2D
// strokes, and the ink of what is loading. One shared frame loop draws them all at 30 frames a
// second; a canvas off screen or in a hidden tab is not drawn, and with reduced motion each shows
// one still frame. The React build imports this entry rather than bundling a copy, so a page has
// one clock however it mounts its loaders.

export {
  BEAT,
  GROW_PERIOD,
  POOL,
  SMALL,
  clamp01,
  dot,
  ease,
  glyph,
  hashD,
  leaf,
  prepare,
  setFont,
  strokeWidth,
  text,
  toInk,
  type DrawFn,
  type Ink,
} from './paint'

export {
  PLANTS,
  PLANT_FOR_KIND,
  PLANT_NAMES,
  drawBloom,
  drawDandelion,
  drawLeaf,
  drawMycelium,
  drawReeds,
  drawSeedhead,
  drawSprout,
  drawTendril,
  drawWreath,
  pickPlant,
  type LoaderKind,
  type PlantName,
} from './plants'

export {
  STEP_ORBS,
  budFigure,
  drawBreath,
  drawBud,
  drawCompose,
  drawConstellation,
  drawScan,
  drawShape,
  stepOrbForCapability,
  type CapabilityKind,
  type StepOrbKind,
} from './orbs'

export { STILL_T, animateCanvas, onFrame, prefersReducedMotion, type AnimatedCanvas } from './clock'

export { DELETE_MS, TYPE_MS, TerminalTyping, mountTerminalText, type TerminalText } from './terminal'

export {
  LOADER_OVERLAY_STYLE,
  entityColor,
  mountPlantLoader,
  mountPlantLoaderOverlay,
  type LoaderEntity,
  type MountedPlantLoader,
  type MountedPlantLoaderOverlay,
  type PlantLoaderOptions,
  type PlantLoaderOverlayOptions,
} from './mount'
