// A stage: the machine's scene and parts (./parts), coloured by entity, plus the pieces a scene of
// several objects stands on (islands, perches, the tree, the gong, bells, the shell, a listener) and
// tap targets. `emit` (./emit) writes a stage out as a figure's files.
import * as k from "./kit";
import * as G from "./lathe";
import type { Vec3 } from "./lathe";
import type { FitOptions, Point3 } from "./kit";
import type { SceneLink, SceneTrack } from "./types";
import { scene, polar, UP, TAU } from "./parts";
import { linkEnds, trackAt } from "./track";

export { trackAt };

export { k, G, polar, UP, TAU };
const fix = (n: number) => Number(n.toFixed(1));

/** What a tap on a part plays: `tap` (its kind), `count`, `kick` (the parts it sets off), a `pad` to widen it, `whole` for an object in several pieces. */
export interface TapSpec { tap: string; count?: number; kick?: string; pad?: [Vec3, number, number?]; whole?: string }
/** The entities a part can be coloured as: Orbiter, Audio (a track), Entangled World, Release (a clip). */
export type Entity = "orb" | "trk" | "wld" | "clip";

// The colours are the platform's: white lines, and the four entity colours. Inside a page the figure
// reads the page's `--ps-entity-*` tokens (each theme preset carries its own); as a picture alone it
// falls back to the defaults below.
//   Orbiter = green · Audio (a track) = pink · Entangled World = blue · a Release (a clip) = amber
// `.hm-acc` (the parts' lit solids) is a ramp round one of them (`--lf`), green unless a part says
// otherwise; `.lf-ink` only colours a part's lines.
export const ENTITY: Record<Entity, string> = { orb: "var(--ps-entity-orbiter,oklch(0.78 0.12 165))", trk: "var(--ps-entity-track,oklch(0.78 0.12 350))", wld: "var(--ps-entity-world,oklch(0.78 0.1 230))", clip: "var(--ps-entity-clip,oklch(0.78 0.1 70))" };
const mix = (pct: number, with_: string) => `color-mix(in oklab,var(--lf) ${pct}%,${with_})`;
const ramp = (dark: boolean) => `--anatomy-paper:${mix(dark ? 50 : 78, "#000")};--anatomy-face:${mix(dark ? 78 : 90, "#000")};--anatomy-top:var(--lf);${[dark ? 50 : 70, dark ? 64 : 80, dark ? 78 : 90, dark ? 90 : 96].map((p, i) => `--anatomy-shade-${i}:${mix(p, "#000")}`).join(";")};--anatomy-hi:${dark ? mix(45, "#fff") : mix(38, "#000")};--anatomy-mid:${dark ? "var(--lf)" : mix(70, "#000")}`;
export const CSS = `.iso-svg{--lf:${ENTITY.orb}}`
  + Object.entries(ENTITY).map(([name, colour]) => `.lf-${name}{--lf:${colour}}`).join("")
  + `.hm-acc{${ramp(true)}}[data-theme="light"] .hm-acc{${ramp(false)}}`
  + `.lf-ink{--anatomy-hi:var(--lf)}[data-theme="light"] .lf-ink{--anatomy-hi:${mix(62, "#000")}}`
  + `.hm-beam{fill:none;stroke:var(--lf);stroke-width:1.1;stroke-dasharray:1 3.2;stroke-linecap:round;opacity:.55}[data-theme="light"] .hm-beam{stroke:${mix(70, "#000")}}`
  + `[data-tap]{cursor:pointer}.lf-pad{fill:transparent;stroke:none}`
  + `.lf-ping{fill:none;stroke:var(--lf);stroke-width:1;transform-box:fill-box;transform-origin:center;pointer-events:none}[data-theme="light"] .lf-ping{stroke:${mix(70, "#000")}}`;

// Screen directions on the floor, for the default camera (azimuth 45°): `a` runs to the right of
// the screen, `b` toward the viewer (down the screen at half the rate).
const H = Math.SQRT1_2;
export function uv(a: number, b: number): [number, number];
export function uv(a: number, b: number, z: number): Vec3;
export function uv(a: number, b: number, z?: number): [number, number] | Vec3 {
  return z === undefined ? [(a + b) * H, (b - a) * H] : [(a + b) * H, (b - a) * H, z];
}
export const RIGHT: Vec3 = [H, -H, 0];

type Scene = ReturnType<typeof scene>;
/** A scene with the stage's own pieces on it. */
export type Stage = Scene & {
  tag(from: number, attrs: TapSpec): void;
  tapped<R>(attrs: TapSpec, make: () => R): R;
  island(cx: number, cy: number, r: number, h?: number): void;
  tree(x: number, y: number, z?: number, options?: { h?: number; name?: string; bloom?: string }): { top: Vec3; heart: Vec3; fh: number };
  gong(x: number, y: number, z?: number, options?: { r?: number; name?: string }): Vec3;
  bell(x: number, y: number, z?: number, options?: { h?: number; size?: number; shape?: "cube" | "gem"; name?: string }): void;
  shell(x: number, y: number, z?: number, options?: { h?: number; r0?: number; r1?: number; turns?: number }): Vec3[];
  listener(x: number, y: number, z?: number, name?: string, options?: { h?: number }): void;
  perch(x: number, y: number, z?: number, options?: { h?: number; half?: number }): Vec3;
  cable(a: number[], b: number[], options?: { via?: number[][]; tone?: k.Tone }): void;
  anchor(p: Vec3): [number, number];
};

export function stage(width: number, height: number, extremes: Point3[], fit: FitOptions = {}): Stage {
  const T = scene(width, height, extremes, fit) as Stage;
  const { P, S, L, D, put, at, acc } = T;

  // Mark what was put since `from` as one tap target: `tap` is what the page plays, `count` goes
  // with it, `kick` names the parts it sets off ("bloom,sprout0@0.2": a part, and one 0.2 s later).
  // `pad` ([point, radius]) adds an unseen disc so a small thing is easy to hit with a finger.
  // `whole` names an object put in several pieces, so the page can measure a tap against all of it.
  T.tag = (from, { tap, count, kick, pad, whole }) => {
    const attrs = `data-tap="${tap}"${count === undefined ? "" : ` data-count="${count}"`}${kick ? ` data-kick="${kick}"` : ""}${whole ? ` data-whole="${whole}"` : ""}`;
    for (let i = from; i < T.items.length; i++) T.items[i].svg = `<g ${attrs}>${T.items[i].svg}</g>`;
    if (pad) { const [x, y] = at(pad[0]); put(pad[0], `<g ${attrs}><circle class="lf-pad" cx="${fix(x)}" cy="${fix(y)}" r="${fix(pad[1] * G.scaleOf(P))}"/></g>`, pad[2] ?? 0.9); }
  };
  T.tapped = (attrs, make) => { const from = T.items.length; const made = make(); T.tag(from, attrs); return made; };

  // ---- colour: each shared part takes its entity's colour. `ink` colours its lines, `lit` its lit solids.
  type Colourable = "ball" | "bars" | "world" | "saucer";
  const coloured = (name: Colourable, how: (svg: string, i: number) => string) => { const make = T[name] as (...args: unknown[]) => unknown; (T as unknown as Record<string, unknown>)[name] = (...args: unknown[]) => { const from = T.items.length; const made = make(...args); for (let i = from; i < T.items.length; i++) T.items[i].svg = how(T.items[i].svg, i - from); return made; }; };
  const ink = (entity: Entity) => (svg: string) => `<g class="lf-ink lf-${entity}">${svg}</g>`;
  const lit = (entity: Entity) => (svg: string) => svg.split('class="hm-acc"').join(`class="hm-acc lf-${entity}"`);
  coloured("ball", lit("trk"));
  coloured("bars", ink("trk"));
  coloured("world", ink("wld"));
  coloured("saucer", ink("orb"));
  // the sprouts take the four colours in turn, as the garden's plants did (draw/garden.ts)
  let sprouts = 0;
  const sprout = T.sprout;
  T.sprout = (...args) => { const from = T.items.length, entity = (["clip", "trk", "wld", "orb"] as const)[sprouts++ % 4]; const made = sprout(...args); for (let i = from; i < T.items.length; i++) T.items[i].svg = lit(entity)(T.items[i].svg); return made; };

  // ---- a round deck anywhere on the floor (the scene's own `round` only stands at the centre)
  T.island = (cx, cy, r, h = 8) => {
    put([cx, cy, -h], `<path class="iso-halo" d="${k.cylinder(cx, cy, r, -h - 3, h, P, 72).fill}"/>`, -3000);
    const screws = Array.from({ length: 8 }, (_, i): [number, number] => { const [x, y] = polar(r - 12, i * 45 + 22.5); return [cx + x, cy + y]; });
    put([cx, cy, -h], S(k.cylinder(cx, cy, r, -h, h, P, 96, 1.4), { tone: "mid", inner: L(k.sideArc(cx, cy, r, -h / 2, P, 72), { tone: "faint" }) })
      + L(k.ring(cx, cy, r - 5, 0, P, 96), { tone: "lo" })
      + L(screws.map(([x, y]) => k.ring(x, y, 2.2, 0, P, 14)).join(""), { tone: "lo" }) + D(screws.map(([x, y]) => at([x, y, 0])), { size: 0.5 }), -2000);
  };

  // ---- the tree at the centre of the garden: a straight stem, five pairs of branches with their
  // leaflets, a fan flower on top with a lit heart, a ring of studs round the root.
  // It lies in the plane that faces the viewer. Each pair is a part (`name`0..4), the flower is `bloom`.
  T.tree = (x, y, z = 0, { h = 110, name = "tree", bloom = "bloom" } = {}) => {
    put([x, y, z], S(k.cylinder(x, y, 5, z, 1.6, P, 20, 0.4), { tone: "mid" }), -0.2);
    put([x, y, z], S(k.cylinder(x, y, 1.4, z + 1.6, h - 1.6, P, 12), { tone: "hi", crease: "none" }));
    const studs = Array.from({ length: 14 }, (_, i) => { const [dx, dy] = polar(12, (i + 0.5) * (360 / 14)); return at([x + dx, y + dy, z]); });
    put([x, y, z], D(studs, { size: 0.55, tone: "mid" }), -0.4);
    const lean = 0.92;
    for (let j = 0; j < 5; j++) {
      const o: Vec3 = [x, y, z + h * (0.15 + j * 0.155)], len = h * (j === 0 ? 0.2 : 0.26);
      let svg = "";
      for (const s of [-1, 1]) {
        const tip: Vec3 = [o[0] + RIGHT[0] * s * len * Math.sin(lean), o[1] + RIGHT[1] * s * len * Math.sin(lean), o[2] + len * Math.cos(lean)];
        svg += T.tubeStr([o, tip], 0.55, { tone: "hi" });
        for (let i = 1; i <= 3; i++) {
          const q = G.lerp3(o, tip, i / 3.4), l = len * 0.34 * (1 - 0.14 * i);
          svg += T.leaf(q, s * 0.2, l, l * 0.2, RIGHT) + T.leaf(q, s * 1.42, l, l * 0.2, RIGHT);
        }
      }
      put(o, svg, 0.3 + j * 0.01, { part: name + j });
      T.part(name + j, "nod", { pivot: at(o).map(fix), amp: j % 2 ? 5 : -5 });
    }
    // the head: a cup, a fan of seven long petals behind five short ones, and three stamens that end
    // in a bead each, in the three colours the garden plays in
    const top: Vec3 = [x, y, z + h], fh = h * 0.24;
    const cup = S(G.solidOf([[-fh * 0.16, h * 0.012], [-fh * 0.04, h * 0.03, 1], [fh * 0.1, h * 0.034]], UP(top), P, { steps: 24 }), { tone: "hi", crease: "lo" });
    const outer = [-0.96, -0.64, -0.32, 0, 0.32, 0.64, 0.96].map((d) => T.leaf(top, d, fh * (1 - Math.abs(d) * 0.16), fh * 0.13, RIGHT)).join("");
    const inner = [-0.5, -0.25, 0, 0.25, 0.5].map((d) => T.leaf(top, d, fh * 0.6, fh * 0.1, RIGHT)).join("");
    const beads = ([[-0.42, "trk"], [0, "orb"], [0.42, "wld"]] as const).map(([d, entity]) => {
      const tip: Vec3 = [top[0] + RIGHT[0] * Math.sin(d) * fh * 1.14, top[1] + RIGHT[1] * Math.sin(d) * fh * 1.14, top[2] + Math.cos(d) * fh * 1.14];
      return `${T.tubeStr([top, tip], 0.4, { tone: "hi" })}<g class="lf-${entity}">${acc(S(G.sphereOf([tip[0] + 0.4, tip[1] + 0.4, tip[2]], h * 0.02, P, { steps: 24 })))}</g>`;
    }).join("");
    const heart: Vec3 = [top[0], top[1], top[2] + fh * 0.62];
    put(top, `${outer}${inner}${beads}${cup}`, 0.6, { part: bloom });
    T.part(bloom, "grow", { pivot: at(top).map(fix), amp: 0.16 });
    return { top, heart, fh };
  };

  // ---- the gong (the hero's moon): a disc hanging in a frame, facing the viewer
  T.gong = (x, y, z = 0, { r = 11, name = "gong" } = {}) => {
    const hang = z + r * 2 + 9, half = r + 4;
    for (const s of [-1, 1]) {
      const [px, py] = [x + RIGHT[0] * s * half, y + RIGHT[1] * s * half];
      put([px, py, z], S(k.cylinder(px, py, 2.4, z, 1.2, P, 14), { tone: "lo" }) + S(k.cylinder(px, py, 0.9, z + 1.2, hang - z - 1.2, P, 10), { tone: "mid", crease: "none" }));
    }
    const bar = [-1, 1].map((s): Vec3 => [x + RIGHT[0] * s * half, y + RIGHT[1] * s * half, hang]);
    put([x, y, hang], T.tubeStr(bar, 0.8, { tone: "mid" }), 0.2);
    const c: Vec3 = [x, y, hang - 4 - r], F = G.frameAlong(c, [H, H, 0]);
    const cords = [-0.5, 0.5].map((s) => L(T.path3([[x + RIGHT[0] * s * r, y + RIGHT[1] * s * r, hang], [x + RIGHT[0] * s * r, y + RIGHT[1] * s * r, c[2] + r * 0.86]]), { tone: "mid" })).join("");
    put(c, `${cords}${S(G.disc(-0.7, 0.7, r, F, P, { steps: 48 }), { tone: "hi", crease: "lo" })}${L(G.circleOf(F, 0.7, r * 0.42, P), { tone: "lo" })}${D([at([c[0] + H * 0.7, c[1] + H * 0.7, c[2]])], { size: 0.6 })}`, 0.4, { part: name });
    T.part(name, "nod", { pivot: at([x, y, hang]).map(fix), amp: 9 });
    return c;
  };

  // ---- a bell: a small solid on a post (the hero's drifting solids). `shape`: "cube" or "gem".
  T.bell = (x, y, z = 0, { h = 26, size = 5, shape = "cube", name = "bell" } = {}) => {
    put([x, y, z], S(k.cylinder(x, y, 2.6, z, 1.2, P, 14), { tone: "lo" }) + S(k.cylinder(x, y, 0.8, z + 1.2, h - 1.2, P, 8), { tone: "mid", crease: "none" }));
    const body = shape === "cube"
      ? S(k.slabOf({ x: x - size, y: y - size, w: size * 2, d: size * 2, r: 0.8 }, z + h, size * 2, P, 2, 0.4), { tone: "hi", crease: "lo" })
      : S(k.extrude(k.circleRing(x, y, size * 1.15, 6), z + h, size * 1.7, P), { tone: "hi", crease: "lo" });
    put([x, y, z + h], body, 0.3, { part: name });
    T.part(name, "dip", { amp: -3 });
  };

  // ---- the shell: a ramp that winds down round a post, wide at the foot. Returns the way down it.
  T.shell = (x, y, z = 0, { h = 44, r0 = 4, r1 = 22, turns = 2.6 } = {}) => {
    put([x, y, z], S(k.cylinder(x, y, 4, z, 1.4, P, 18, 0.3), { tone: "mid" }), -0.2);
    put([x, y, z], S(k.cylinder(x, y, 1.6, z + 1.4, h + 3, P, 12), { tone: "mid", crease: "none" }) + S(G.sphereOf([x, y, z + h + 5.6], 2.4, P, { steps: 24 }), { tone: "hi" }), 0.1);
    const n = Math.round(turns * 40), way: Vec3[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, a = t * turns * TAU + 0.6, r = r0 * (r1 / r0) ** t; way.push([x + r * Math.cos(a), y + r * Math.sin(a), z + 2 + (h - 2) * (1 - t) ** 1.25]); }
    T.tube(way, 1, { tone: "hi", max: 9 });
    // spokes from the post to the ramp, a third of a turn apart
    for (let i = 4; i < n; i += Math.round(n / (turns * 3))) put(way[i], T.tubeStr([[x, y, way[i][2]], way[i]], 0.45, { tone: "mid" }), -0.3);
    return way;
  };

  // ---- a listener: headphones on a stand, one part so it can come and go
  T.listener = (x, y, z = 0, name = "listener", { h = 22 } = {}) => {
    const hang = z + h, half = 6.5, AX: Vec3 = [1, 0, 0];
    const band = Array.from({ length: 13 }, (_, i): Vec3 => [x + AX[0] * half * Math.cos((i / 12) * Math.PI), y + AX[1] * half * Math.cos((i / 12) * Math.PI), hang - 6 + 6.5 * Math.sin((i / 12) * Math.PI)]);
    const cup = (s: number) => { const F = G.frameAlong([x + AX[0] * s * half, y + AX[1] * s * half, hang - 8], [AX[0] * s, AX[1] * s, 0]); return S(G.disc(-1, 2, 3.8, F, P), { tone: "hi", crease: "lo", inner: L(G.arcOf(F, 0.4, 3.8, P), { tone: "faint" }) }); };
    const stand = S(k.cylinder(x, y, 2.6, z, 1.2, P, 14), { tone: "lo" }) + S(k.cylinder(x, y, 0.8, z + 1.2, h - 1, P, 8), { tone: "mid", crease: "none" });
    put([x, y, z], `${stand}${cup(-1)}${T.tubeStr(band, 0.75, { tone: "hi" })}${cup(1)}`, 0.2, { part: name });
  };

  // ---- a perch: a post with a bar across its top, for an illustration's branch to lie on.
  // Returns the middle of the bar, where the page stands the illustration.
  T.perch = (x, y, z = 0, { h = 60, half = 18 } = {}) => {
    put([x, y, z], S(k.cylinder(x, y, 5, z, 1.6, P, 20, 0.4), { tone: "mid" }), -0.2);
    T.post(x, y, z + 1.6, z + h, 1.4, "hi");
    put([x, y, z + h], T.tubeStr([-1, 1].map((s): Vec3 => [x + RIGHT[0] * s * half, y + RIGHT[1] * s * half, z + h]), 1, { tone: "hi" }), 0.3);
    return [x, y, z + h];
  };

  // ---- a thin rail between two floor points (a cable on the deck), ending in terminal dots
  T.cable = (a, b, { via = [], tone = "lo" } = {}) => put([a[0], a[1], 0], k.wireSvg(at([a[0], a[1], 0]), at([b[0], b[1], 0]), { via: via.map(([x, y]) => at([x, y, 0])), tone, size: 1 }), -900);

  // where on the picture a point is, as fractions of its width and height (for the page's own text)
  T.anchor = (p) => { const [x, y] = at(p); return [Number((x / width).toFixed(4)), Number((y / height).toFixed(4))]; };
  return T;
}

// A ball's trigger over a track: a post outside it, an arm, and a flag the ball flicks (home-machine/build.mjs).
export function trigger(T: Stage, post: [number, number], over: [number, number], z: number, name: string) {
  const [px, py] = post, [hx, hy] = over;
  T.put([px, py, 0], T.S(k.cylinder(px, py, 2.2, 0, 1.2, T.P, 14), { tone: "lo" }) + T.S(k.cylinder(px, py, 0.8, 1.2, z + 12, T.P, 8), { tone: "mid", crease: "none" }), 0.1);
  T.put([hx, hy, z + 13], T.tubeStr([[px, py, z + 13], [hx, hy, z + 13]], 0.6, { tone: "mid" }), 7);
  T.put([hx, hy, z + 13], T.S(k.cylinder(hx, hy, 0.5, z + 7.4, 5.6, T.P, 6), { tone: "hi", crease: "none" }) + T.S(G.sphereOf([hx, hy, z + 6.6], 1.5, T.P, { steps: 20 }), { tone: "hi" }), 7.2, { part: name });
  T.part(name, "nod", { pivot: T.at([hx, hy, z + 13]).map(fix), amp: 38 });
}

export const flat = (points: number[][]) => points.flatMap((p) => p.map(fix));
/** A sampled track: flat xyz triples, the seconds one lap takes, and whether it loops. */
export type Track = SceneTrack;
/** The Orbiter's beam to its World: the part that carries it, the offset from the craft, the World's centre and radius. */
export type Link = Pick<SceneLink, "part" | "off" | "ball" | "r">;
export function beamSvg(T: Stage, link: Link, rest: Vec3) {
  return `<path data-part="${link.part}" class="hm-beam" d="${T.path3(linkEnds(link, rest))}"/>`;
}
