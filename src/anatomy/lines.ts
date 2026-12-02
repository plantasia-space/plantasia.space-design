// Flat line work for a build script: the kit's straight-run paths as polylines, polylines joined end
// to start, and build-time hidden-line removal. A module screen merges items of one look into one
// path, so an on-screen background fill cannot keep painter's order: a figure is made opaque here, by
// cutting the lines a nearer part covers, and the screen draws plain lines.
//
// Consumers to switch once a version with this is published (each carries its own copy now):
//   orbiters  figures/compressor/build.ts   runs, joined, inside, visible
//   orbiters  figures/cuckoo/build.ts       runs, joined
//   orbiters  figures/pitched/build.ts      runs, joined

/** A point in the plane: screen units, y down. */
export type Flat = [number, number];

/** An SVG path of straight runs (the kit's own: M, L, Z) as polylines. Throws on a curve. */
export function runs(d: string): Flat[][] {
  if (/[ACQS]/.test(d)) throw new Error("a curve in a kit path: only straight runs convert");
  const out: Flat[][] = [];
  for (const m of d.matchAll(/([MLZ])\s*(-?[\d.]+)?\s*(-?[\d.]+)?/g)) {
    if (m[1] === "M") out.push([[+m[2]!, +m[3]!]]);
    else if (m[1] === "L") out[out.length - 1]!.push([+m[2]!, +m[3]!]);
    else if (out.length) out[out.length - 1]!.push(out[out.length - 1]![0]!);
  }
  return out.filter((r) => r.length > 1);
}

/** Polylines joined end to start where they meet (within 0.05), so a screen gets few items. */
export function joined(lines: Flat[][]): Flat[][] {
  const near = (a: Flat, b: Flat) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;
  const pool = lines.map((l) => [...l]);
  const out: Flat[][] = [];
  while (pool.length) {
    let line = pool.shift()!;
    for (let grew = true; grew; ) {
      grew = false;
      for (let i = 0; i < pool.length; i++) {
        const o = pool[i]!;
        if (near(line[line.length - 1]!, o[0]!)) line = [...line, ...o.slice(1)];
        else if (near(line[line.length - 1]!, o[o.length - 1]!)) line = [...line, ...[...o].reverse().slice(1)];
        else if (near(line[0]!, o[o.length - 1]!)) line = [...o, ...line.slice(1)];
        else if (near(line[0]!, o[0]!)) line = [...[...o].reverse(), ...line.slice(1)];
        else continue;
        pool.splice(i, 1);
        grew = true;
        break;
      }
    }
    out.push(line);
  }
  return out;
}

/** Whether `p` is inside a closed loop (even-odd). */
export function inside(p: Flat, loop: Flat[]): boolean {
  let hit = false;
  for (let i = 0, j = loop.length - 1; i < loop.length; j = i++) {
    const [xi, yi] = loop[i]!, [xj, yj] = loop[j]!;
    if ((yi > p[1]) !== (yj > p[1]) && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) hit = !hit;
  }
  return hit;
}

/**
 * Hidden lines removed: each line cut into the stretches no nearer part's silhouette (`covers`, closed
 * loops) covers. Sampled every `step` along each segment (the figure is still: this runs once, at build
 * time), so a screen draws plain lines and stays one look each.
 */
export function visible(lines: Flat[][], covers: Flat[][], step: number): Flat[][] {
  if (!covers.length) return lines;
  const hidden = (p: Flat) => covers.some((loop) => inside(p, loop));
  const out: Flat[][] = [];
  for (const line of lines) {
    let run: Flat[] = [];
    const flush = () => { if (run.length > 1) out.push(run); run = []; };
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1]!, b = line[i]!;
      const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step));
      for (let t = i === 1 ? 0 : 1; t <= n; t++) {
        const p: Flat = [a[0] + ((b[0] - a[0]) * t) / n, a[1] + ((b[1] - a[1]) * t) / n];
        if (hidden(p)) flush();
        else run.push(p);
      }
    }
    flush();
  }
  // Straight runs back to their corners: drop the points a run passes straight through.
  return out.map((run) => run.filter((p, i) => {
    if (i === 0 || i === run.length - 1) return true;
    const [a, b] = [run[i - 1]!, run[i + 1]!];
    return Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0])) > 1e-6;
  }));
}
