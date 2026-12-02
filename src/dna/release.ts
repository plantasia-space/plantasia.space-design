// Turning a released world back into its DNA figures.
//
// A world's figures are drawn from authored data with a seeded RNG, so any app can redraw
// them given the same inputs. A release snapshot carries those inputs, but not in the shape
// the generators take: the per-section parameters are stored as JSON strings, and the two
// planet metrics the world figure reads are derived rather than stored. This module is the
// one place that translation lives, so every app arrives at the same figure.
//
// FIDELITY NOTE — the form that produced the released images passes only the world figure
// any planet metrics, and passes neither a gravity nor an explicit seed to the other five.
// Those five therefore drew at the default gravity, and their seed came from the world id.
// This adapter reproduces that exactly: it must not "helpfully" feed gravity into a section
// figure, or the redrawn figure stops matching the image the release shipped.

import { deriveElementColor, type ElementColor, type StyleMatrix } from "./element-color";
import type { WorldFigureParams, WorldPlanetMetrics } from "./world";
import type { FloraFigureParams } from "./flora";
import type { GeographyFigureParams } from "./geography";
import type { FaunaFigureParams } from "./fauna";
import type { SocietyFigureParams } from "./society";
import type { HistoryFigureParams } from "./history";

const G_EARTH = 9.80665;

/** The six figures a world has. */
export const DNA_FIGURE_SECTIONS = [
  "world",
  "geography",
  "flora",
  "fauna",
  "society",
  "history",
] as const;

export type DnaFigureSection = (typeof DNA_FIGURE_SECTIONS)[number];

/**
 * A track is authored against a narration section, and two of those — the introduction and
 * the coda — describe the world as a whole rather than one of its five aspects. They map to
 * the world figure. Anything unrecognised, including a track with no section at all, returns
 * null so the caller picks its own fallback rather than being handed a silent default.
 */
export function figureSectionForNarration(section?: string | null): DnaFigureSection | null {
  if (!section) return null;
  if (section === "worldIntroduction" || section === "narrativeCoda") return "world";
  return (DNA_FIGURE_SECTIONS as readonly string[]).includes(section)
    ? (section as DnaFigureSection)
    : null;
}

/** The per-section blocks are stored as JSON strings; older or hand-written data may not be. */
function parseBlock(value: unknown): Record<string, any> {
  if (!value) return {};
  if (typeof value === "object") return value as Record<string, any>;
  if (typeof value !== "string") return {};
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

/** Loose shape: only the parts of a release this module reads. */
export type WorldReleaseLike = {
  worldId?: string;
  release?: { metadata?: any; worldId?: string; [key: string]: any };
  metadata?: any;
  [key: string]: any;
};

export type DnaReleaseInputs = {
  worldId?: string;
  /** The colour the world's figures are stroked in, from the release's style matrix. */
  elementColor: ElementColor;
  styleMatrix: StyleMatrix;
  world: WorldFigureParams;
  geography: GeographyFigureParams;
  flora: FloraFigureParams;
  fauna: FaunaFigureParams;
  society: SocietyFigureParams;
  history: HistoryFigureParams;
};

/**
 * The two metrics the world figure reads, derived the way the authoring form derives them:
 * frequency falls back to one turn per orbital period, gravity to mass over radius squared.
 */
export function planetMetricsFromAstronomicalBody(body: any): WorldPlanetMetrics {
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
  /**
   * The form tested PRESENCE and then coerced — `parameters.frequencyCpd != null ?
   * Number(parameters.frequencyCpd) : …` — so a value stored as a numeric string was a number by
   * the time it reached the figure. Requiring `typeof === "number"` here instead would silently
   * discard it and fall through to `1 / period`, and that changes `fNorm` and with it the camera
   * yaw, the sampling density, the ripple order, the amplitude and `scaleZ`: a visibly different
   * world figure from the one the release shipped. Only NaN is filtered on top — the form had no
   * such guard, but a NaN metric is one it could never have DRAWN with, so nothing released is
   * being reinterpreted. A `Number("")` of 0 is kept, because the form kept it too.
   */
  const coerce = (v: unknown) => (v != null ? num(Number(v)) : undefined);
  const period = num(body?.period);
  const radius = num(body?.radius);
  const mass = num(body?.mass);

  const frequency_cpd =
    coerce(body?.frequencyCpd) ??
    coerce(body?.frequency_cpd) ??
    (period && period > 0 ? 1 / period : undefined);

  const gravity_ms2 =
    coerce(body?.gravityMs2) ??
    coerce(body?.gravity_ms2) ??
    (mass != null && radius != null && radius > 0 ? (G_EARTH * mass) / (radius * radius) : undefined);

  return {
    period,
    radius,
    mass,
    a: num(body?.a),
    frequency_cpd,
    gravity_ms2,
  };
}

/**
 * Read a released world's snapshot and return ready-to-draw parameters for all six figures.
 *
 * Accepts the whole `/entangled-worlds/{id}/release` response, its `release` object, or a bare
 * metadata object.
 *
 * The world id is NOT inside the snapshot — a release is always reached through its world, so
 * the id is already in hand. It comes from the response envelope, or pass it explicitly when
 * handing in a bare metadata object. The world figure is seeded from it, so it is only optional
 * in the sense that a caller with no id gets the unseeded figure.
 */
export function dnaInputsFromRelease(
  release: WorldReleaseLike | null | undefined,
  options: { worldId?: string } = {}
): DnaReleaseInputs | null {
  if (!release) return null;

  const metadata = release.release?.metadata ?? release.metadata ?? release;
  const stepOne = metadata?.step_one;
  if (!stepOne) return null;

  const elementals = stepOne.worldbuilding_elementals || {};
  const worldId = options.worldId ?? release.worldId ?? release.release?.worldId;

  const styleMatrixRaw = elementals.styleMatrix;
  const styleMatrix: StyleMatrix =
    styleMatrixRaw && typeof styleMatrixRaw === "object" && !Array.isArray(styleMatrixRaw)
      ? { x: Number(styleMatrixRaw.x) || 0, y: Number(styleMatrixRaw.y) || 0 }
      : { x: 0, y: 0 };

  const geography = parseBlock(elementals.geography);
  const flora = parseBlock(elementals.flora);
  const fauna = parseBlock(elementals.fauna);
  const society = parseBlock(elementals.society);
  const history = parseBlock(elementals.history);

  // Only the world figure receives planet metrics — see the fidelity note above.
  return {
    worldId,
    elementColor: deriveElementColor(styleMatrix),
    styleMatrix,
    world: {
      worldId,
      planetMetrics: planetMetricsFromAstronomicalBody(stepOne.astronomical_body),
    },
    geography: {
      worldId,
      terrestrial: geography.terrestrialBiomes || [],
      freshwater: geography.freshwaterBiomes || [],
      marine: geography.marineBiomes || [],
    },
    flora: {
      worldId,
      abundance: flora.abundance,
      types: flora.types || [],
      culturalValue: flora.culturalValue,
    },
    fauna: {
      worldId,
      diversity: fauna.diversity,
      intelligence: fauna.intelligence,
      relationship: fauna.relationship,
    },
    society: {
      worldId,
      civilization: society.civilization,
      beliefs: society.beliefs,
      techLevel: society.techLevel,
      energy: society.energy,
    },
    history: {
      worldId,
      age: history.age,
      foundingEvent: history.foundingEvent,
      majorConflict: history.majorConflict,
    },
  };
}
