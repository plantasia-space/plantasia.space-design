// Anatomy figures, the build side (Node): the isometric kit, the machine's parts, the stage helpers
// and the writer, for a build script that draws a figure and writes its files. What a figure shows,
// and what it means, stays with the app that draws it.
//
// The kit is a variation of Anatomy (MIT, © 2026 Ryan); see LICENSE-anatomy beside this file.
export * as k from "./kit";
export * as G from "./lathe";
export * from "./tube";
export { scene, polar, UP, TAU, type Item, type PartSpec, type Camera } from "./parts";
export { stage, trigger, beamSvg, flat, trackAt, uv, RIGHT, CSS, ENTITY, type Stage, type TapSpec, type Entity, type Track, type Link } from "./stage";
export { runs, joined, inside, visible, type Flat } from "./lines";
export { emit, buildFigures, type Figure, type EmitOptions } from "./emit";
export { kitSource, runtimeSource } from "./source";
export type { Frame, Vec3, Knot, Profile, LatheOptions } from "./lathe";
export type * from "./types";
