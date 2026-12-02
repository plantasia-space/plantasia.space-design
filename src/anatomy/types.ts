// What a built figure carries from its build script to the page: `<name>.json`, beside the picture.
// Shared by the build side (emit) and the page side (the runtime), so both read one shape.
// Plain data only: no DOM, no Node.

export type Vec = [number, number, number];

/** A sampled path a mover follows: flat xyz triples, the seconds one lap takes, and whether it loops. */
export interface SceneTrack {
  pts: number[];
  period: number;
  closed?: boolean;
  /** Fade a mover in over [0] seconds, and out between [1] and [2]. */
  fade?: [number, number, number];
}

/** Something the page moves along a track (a ball, the Orbiter): it was drawn at `rest`. */
export interface SceneMover {
  name: string;
  track: string;
  offset: number;
  rest: Vec;
  /** Added to its depth, to settle ties with what it passes. */
  bias: number;
}

/** A line the page redraws each frame between a mover and a ball (the Orbiter's beam). */
export interface SceneLink {
  part: string;
  mover: string;
  off: Vec;
  ball: Vec;
  r: number;
}

/** A part answering a mover as it passes `at` seconds into the track, for `dur` of a lap. */
export interface SceneEvent {
  track: string;
  at: number;
  dur: number;
  part?: string;
  /** What the page may play as the part starts to answer. */
  voice?: string;
  /** A bar's place in its row. */
  step?: number;
}

/** How the page moves a named part. */
export interface ScenePart {
  kind: "dip" | "nod" | "grow" | "slide" | "glow" | "visit" | "frames" | string;
  amp?: number;
  pivot?: number[];
  vec?: number[];
  base?: number;
  period?: number;
  phase?: number;
  stay?: number;
  voice?: string;
  count?: number;
}

/** A part drawn as several frames the page swaps through, one lap each `period`. */
export interface SceneSpin {
  part: string;
  period: number;
}

/** The screen basis of the three axes and the view direction, for moving things in 3D. */
export interface SceneCamera {
  o: number[];
  x: number[];
  y: number[];
  z: number[];
  v: number[];
}

/** A figure's data: everything the page needs to move the picture it was built with. */
export interface FigureScene {
  /** The build's id: the picture carries the same one, and the runtime refuses a mismatch. */
  build: string;
  width: number;
  height: number;
  rest: number;
  tracks: Record<string, SceneTrack>;
  movers: SceneMover[];
  links: SceneLink[];
  events: SceneEvent[];
  spin: SceneSpin[];
  parts: Record<string, ScenePart>;
  camera: SceneCamera;
  /** Named points of the drawing, as fractions of its width and height (for the page's own text). */
  anchors?: Record<string, [number, number]>;
  /** What a tap on the drawing but off every object plays. */
  elseTap?: string;
}

/** What a build script says about its figure: everything but what the writer adds (the build id, size, camera, parts). */
export type FigureData = Partial<Omit<FigureScene, "build" | "width" | "height" | "camera" | "parts">>;

/** A tap on one of the figure's objects. */
export interface FigureTap {
  kind: string;
  count?: number;
  /** Where on the figure, 0 to 1 across. */
  x: number;
  /** Where on the object tapped: 0 to 1 across it. */
  across: number;
  /** 0 at the object's edge to 1 at its centre. */
  inward: number;
}

/** A part answering a mover, reported once as it starts, when the part has a voice. */
export interface FigureEvent {
  voice: string;
  step?: number;
  /** Where on the figure, 0 to 1 across. */
  x: number;
}

export interface FigureHooks {
  tap?: (tap: FigureTap) => void;
  event?: (event: FigureEvent) => void;
  /** How many visitors (`visit` parts) are there now. */
  count?: (n: number) => void;
  /** The ring drawn where a tap lands, by what was tapped: its radius (viewBox px) and how long it lasts. Default 30, 1400 ms. */
  ping?: (kind: string) => { r: number; ms: number } | undefined;
}

/** What `mount` returns: call it to unmount; `pause(true)` holds the figure still. */
export type Mounted = (() => void) & { pause: (on: boolean) => void };
