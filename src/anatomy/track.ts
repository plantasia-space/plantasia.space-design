// The geometry the build and the page must agree on, in one place: where a mover is along its
// track, and where the Orbiter's beam starts and ends. The build draws a mover at `rest` with these;
// the runtime moves it with the same, so nothing jumps on the first frame. Pure: no kit, no DOM.
import type { SceneLink, SceneTrack, Vec } from "./types";

/** Where along a sampled track a mover is at `t` seconds. */
export function trackAt(track: SceneTrack, t: number): Vec {
  const n = track.pts.length / 3, u = (((t % track.period) + track.period) % track.period) / track.period;
  const f = u * (track.closed ? n : n - 1), i = Math.floor(f) % n, j = track.closed ? (i + 1) % n : Math.min(i + 1, n - 1), w = f - Math.floor(f);
  const a = track.pts, lerp = (o: number) => a[i * 3 + o] + (a[j * 3 + o] - a[i * 3 + o]) * w;
  return [lerp(0), lerp(1), lerp(2)];
}

/** The beam's two ends: from under the craft at `p` to the World's surface. */
export function linkEnds(link: Pick<SceneLink, "off" | "ball" | "r">, p: Vec): [Vec, Vec] {
  const from: Vec = [p[0] + link.off[0], p[1] + link.off[1], p[2] + link.off[2]];
  const c = link.ball, d = [from[0] - c[0], from[1] - c[1], from[2] - c[2]], n = Math.hypot(d[0], d[1], d[2]) || 1;
  return [from, [c[0] + (d[0] / n) * link.r, c[1] + (d[1] / n) * link.r, c[2] + (d[2] / n) * link.r]];
}
