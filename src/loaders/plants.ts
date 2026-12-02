// The plant loaders. A few flat strokes in the colour of what is loading, one line width,
// one 5.6 s loop, and every loop ends where it began: never a fade.

import { clamp01, dot, ease, GROW_PERIOD, hashD, leaf, SMALL, strokeWidth, type DrawFn } from './paint'

/** A seedling rises and opens two leaves, then folds them and sinks back. */
export const drawSprout: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const cx = s / 2
  const base = s * 0.86
  const top = s * 0.38
  const grow = ease(f / 0.32) * (1 - ease((f - 0.8) / 0.18))
  const open = ease((f - 0.24) / 0.26) * (1 - ease((f - 0.66) / 0.16))
  const sway = Math.sin(t * 1.2) * 0.03 * open
  c.lineWidth = strokeWidth(s)
  c.globalAlpha = 0.3
  c.beginPath()
  c.moveTo(cx - s * 0.2, base)
  c.lineTo(cx + s * 0.2, base)
  c.stroke()
  if (grow < 0.01) return
  const tipY = base - (base - top) * grow
  const tipX = cx + sway * s
  c.globalAlpha = 1
  c.beginPath()
  c.moveTo(cx, base)
  c.quadraticCurveTo(cx - s * 0.06 * grow, (base + tipY) / 2, tipX, tipY)
  c.stroke()
  const L = s * (small ? 0.28 : 0.24) * open
  const ang = 0.2 + 0.95 * open
  const fillA = small ? 0.5 : 0.16
  leaf(c, tipX, tipY, -Math.PI / 2 - ang, L, 1, 0.28, fillA)
  leaf(c, tipX, tipY, -Math.PI / 2 + ang, L, 1, 0.28, fillA)
}

/** Five petals open and close, turning slowly. */
export const drawBloom: DrawFn = (c, s, t) => {
  const open = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / GROW_PERIOD)
  const fillA = s <= SMALL ? 0.45 : 0.12
  const cx = s / 2
  const L = s * 0.4 * (0.35 + 0.65 * open)
  const wf = 0.16 + 0.14 * open
  const rot = t * 0.15
  c.lineWidth = strokeWidth(s)
  for (let i = 0; i < 5; i++) leaf(c, cx, cx, rot + (i * 2 * Math.PI) / 5, L, 1, wf, fillA)
  dot(c, cx, cx, Math.max(1, s * 0.035), 1)
}

/** A vine curls in, then lets go. */
export const drawTendril: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const head = ease(f / 0.55)
  const tail = ease((f - 0.6) / 0.36)
  const lw = strokeWidth(s)
  c.lineWidth = lw
  if (head <= tail + 0.01) return
  const cx = s / 2
  const turn = (s <= SMALL ? 1.5 : 2.3) * 2 * Math.PI
  const R = s * 0.4
  const rot = t * 0.12
  // Enough points for a smooth curve at any size, and no more.
  const M = Math.max(24, Math.min(140, Math.round(s * 1.5)))
  let x = 0
  let y = 0
  c.globalAlpha = 1
  c.beginPath()
  for (let q = 0; q <= M; q++) {
    const u = tail + ((head - tail) * q) / M
    const th = u * turn + rot
    const r = R * (1 - 0.86 * u)
    x = cx + r * Math.cos(th)
    y = cx + r * Math.sin(th)
    if (q) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  // The growing tip: the last point drawn is the head.
  if (head > 0.02 && head < 1) dot(c, x, y, lw * 1.4, 1)
}

// Mycelium draws a small tree each frame. Its state lives here, not in closures, so a frame
// allocates nothing.
const LENS = [0.34, 0.24, 0.16]
const LENS_SMALL = [0.46, 0.34]
let mc: CanvasRenderingContext2D
let mCyc = 0
let mT = 0
let mR = 0
let mLw = 1
let mLevels = 3
let mSteps = 8
let mLens = LENS
let endX = 0
let endY = 0

// A gently bent segment, drawn up to `lp` (0..1) of its length; leaves its full-length end in endX/endY.
function segment(x: number, y: number, a: number, len: number, bend: number, lp: number, lvl: number): void {
  const ex = x + Math.cos(a) * len
  const ey = y + Math.sin(a) * len
  const qx = (x + ex) / 2 - Math.sin(a) * len * bend
  const qy = (y + ey) / 2 + Math.cos(a) * len * bend
  if (lp > 0) {
    let px = x
    let py = y
    const alpha = 1 - lvl * 0.2
    mc.lineWidth = mLw * (1 - lvl * 0.22)
    mc.globalAlpha = alpha
    mc.beginPath()
    mc.moveTo(x, y)
    for (let k = 1; k <= mSteps; k++) {
      const u = (lp * k) / mSteps
      const iu = 1 - u
      px = iu * iu * x + 2 * iu * u * qx + u * u * ex
      py = iu * iu * y + 2 * iu * u * qy + u * u * ey
      mc.lineTo(px, py)
    }
    mc.stroke()
    if (lp < 1 || lvl === mLevels - 1) dot(mc, px, py, mLw * (0.6 + 0.4 * lp), alpha)
  }
  endX = ex
  endY = ey
}

function thread(x: number, y: number, a: number, lvl: number, seed: number, extent: number): void {
  const lp = clamp01(extent - lvl)
  if (lp <= 0) return
  const bend = (hashD(seed, mCyc + 3) - 0.5) * 0.5
  const sway = 0.035 * Math.sin(mT * 0.8 + seed)
  segment(x, y, a + sway, mR * mLens[lvl] * (0.85 + 0.3 * hashD(seed, mCyc + 7)), bend, lp, lvl)
  if (lp < 1 || lvl >= mLevels - 1) return
  const ex = endX
  const ey = endY
  const sp = 0.32 + 0.34 * hashD(seed, mCyc)
  thread(ex, ey, a + sway - sp, lvl + 1, seed * 2 + 1, extent)
  if (hashD(seed, mCyc + 11) >= 0.25) thread(ex, ey, a + sway + sp, lvl + 1, seed * 2 + 2, extent)
}

/**
 * Threads grow out from the centre, rest, then draw back in, tips first, each thread at its own
 * moment; slightly bent, a few uneven forks, a new angle every cycle.
 */
export const drawMycelium: DrawFn = (c, s, t) => {
  const cyc = Math.floor(t / GROW_PERIOD)
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const cx = s / 2
  mc = c
  mCyc = cyc
  mT = t
  mR = s * 0.46
  mLw = strokeWidth(s)
  mLevels = small ? 2 : 3
  mSteps = small ? 4 : 8
  mLens = small ? LENS_SMALL : LENS
  const n = small ? 3 : 4 + Math.floor(hashD(cyc, 5) * 3)
  const rot = cyc * 2.39996 + t * 0.04
  for (let i = 0; i < n; i++) {
    const g = hashD(i, cyc) * 0.12
    const r = hashD(i + 9, cyc) * 0.1
    const grow = ease((f - g) / 0.42)
    const back = ease((f - 0.62 - r) / 0.3)
    const extent = mLevels * Math.min(grow, 1 - back)
    thread(cx, cx, rot + (i * 2 * Math.PI) / n + (hashD(i, cyc + 1) - 0.5) * 0.6, 0, i + 1, extent)
  }
  dot(c, cx, cx, mLw * 1.8, 1)
}

// Part of a quadratic curve, from u0 to u1 (0..1), as one stroke.
function quadPart(
  c: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  qx: number,
  qy: number,
  x1: number,
  y1: number,
  u0: number,
  u1: number,
  steps: number,
): void {
  if (u1 <= u0) return
  c.beginPath()
  for (let k = 0; k <= steps; k++) {
    const u = u0 + ((u1 - u0) * k) / steps
    const iu = 1 - u
    const px = iu * iu * x0 + 2 * iu * u * qx + u * u * x1
    const py = iu * iu * y0 + 2 * iu * u * qy + u * u * y1
    if (k) c.lineTo(px, py)
    else c.moveTo(px, py)
  }
  c.stroke()
}

const GOLDEN_ANGLE = 2.39996

/** A sunflower's seeds appear in their spiral from the centre out, then leave the same way. */
export const drawSeedhead: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const cx = s / 2
  const lw = strokeWidth(s)
  const n = small ? 13 : 55
  const R = s * 0.4
  const rot = t * 0.2
  // Every seed in one path and one fill: this is the loader seen most.
  c.globalAlpha = 1
  c.beginPath()
  for (let k = 0; k < n; k++) {
    const u = k / (n - 1)
    const g = ease((f - u * 0.4) / 0.1) * (1 - ease((f - 0.58 - u * 0.3) / 0.1))
    if (g <= 0.02) continue
    const r = R * Math.sqrt((k + 0.5) / n)
    const a = rot + k * GOLDEN_ANGLE
    const x = cx + r * Math.cos(a)
    const y = cx + r * Math.sin(a)
    const dr = (small ? lw * 1.3 : lw * (0.9 + 1.1 * u)) * g
    c.moveTo(x + dr, y)
    c.arc(x, y, dr, 0, 7)
  }
  c.fill()
}

/** A vine runs round a ring putting out leaves; its tail follows and takes them back. */
export const drawWreath: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const cx = s / 2
  const lw = strokeWidth(s)
  const R = s * (small ? 0.36 : 0.32)
  const head = ease(f / 0.55)
  const tail = ease((f - 0.5) / 0.46)
  c.lineWidth = lw
  if (head <= tail + 0.005) return
  const rot = -Math.PI / 2 + t * 0.35
  const M = Math.max(24, Math.min(120, Math.round(s * 1.2)))
  let x = 0
  let y = 0
  c.globalAlpha = 1
  c.beginPath()
  for (let q = 0; q <= M; q++) {
    const th = rot + (tail + ((head - tail) * q) / M) * 2 * Math.PI
    x = cx + R * Math.cos(th)
    y = cx + R * Math.sin(th)
    if (q) c.lineTo(x, y)
    else c.moveTo(x, y)
  }
  c.stroke()
  if (head < 1) dot(c, x, y, lw * 1.4, 1)
  const n = small ? 4 : 8
  const fillA = small ? 0.5 : 0.16
  for (let k = 0; k < n; k++) {
    const u = (k + 0.5) / n
    const g = ease((head - u) / 0.1) * (1 - ease((tail - u + 0.1) / 0.1))
    if (g <= 0) continue
    const th = rot + u * 2 * Math.PI
    // Leaves alternate outside and inside the ring.
    const side = k % 2 ? -1 : 1
    leaf(c, cx + R * Math.cos(th), cx + R * Math.sin(th), th + side * (Math.PI / 2 - 0.6), s * (small ? 0.18 : 0.13) * g, 1, 0.3, fillA)
  }
}

const PAPPUS = [-0.55, 0, 0.55]

/** Seeds drift in and gather on the head, rest, then blow away on the wind. */
export const drawDandelion: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const cx = s / 2
  const lw = strokeWidth(s)
  const n = small ? 5 : 8
  const r0 = s * 0.07
  const r1 = s * (small ? 0.36 : 0.3)
  const rot = t * 0.05
  c.lineWidth = lw
  for (let i = 0; i < n; i++) {
    // They arrive around the head, not in a row.
    const order = (i * 3) % n
    const uin = ease((f - order * 0.035) / 0.3)
    // The last one is gone by the loop's end, so the next loop starts empty.
    const uout = ease((f - 0.6 - order * 0.015) / 0.28)
    if (uin <= 0 || uout >= 1) continue
    const a = rot + (i * 2 * Math.PI) / n - (1 - uin) * 1.1
    const far = (1 - uin) * s * 0.5
    const w = uout * uout
    const ox = Math.cos(a) * far + w * s * (0.55 + 0.2 * hashD(i, 3))
    const oy = Math.sin(a) * far - w * s * (0.45 + 0.3 * hashD(i, 4)) + Math.sin(uout * 6 + i) * s * 0.03 * uout
    const ia = r0 + (r1 - r0) * 0.15 * w
    const x1 = cx + ox + Math.cos(a) * r1
    const y1 = cx + oy + Math.sin(a) * r1
    c.globalAlpha = 1
    c.beginPath()
    c.moveTo(cx + ox + Math.cos(a) * ia, cx + oy + Math.sin(a) * ia)
    c.lineTo(x1, y1)
    c.stroke()
    if (small) {
      dot(c, x1, y1, lw * 1.3, 1)
      continue
    }
    // The pappus: a tiny fan at the tip.
    const fl = s * 0.06
    c.beginPath()
    for (let p = 0; p < PAPPUS.length; p++) {
      c.moveTo(x1, y1)
      c.lineTo(x1 + Math.cos(a + PAPPUS[p]) * fl, y1 + Math.sin(a + PAPPUS[p]) * fl)
    }
    c.stroke()
  }
  dot(c, cx, cx, lw * (small ? 1.6 : 2), 1)
}

/** A leaf's outline draws, its veins fill in, then it lets go from the stem. */
export const drawLeaf: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const lw = strokeWidth(s)
  const bx = s * 0.24
  const by = s * 0.8
  const tx = s * 0.78
  const ty = s * 0.2
  const mx = (bx + tx) / 2
  const my = (by + ty) / 2
  const a = Math.atan2(ty - by, tx - bx)
  const L = Math.hypot(tx - bx, ty - by)
  const nx = -Math.sin(a) * L * 0.36
  const ny = Math.cos(a) * L * 0.36
  const steps = small ? 10 : 26
  c.lineWidth = lw
  c.globalAlpha = 1
  const out = ease(f / 0.32)
  const back = ease((f - 0.68) / 0.26)
  quadPart(c, bx, by, mx + nx, my + ny, tx, ty, back, out, steps)
  quadPart(c, bx, by, mx - nx, my - ny, tx, ty, back, out, steps)
  // The midrib, from a little stem past the base.
  const rib = ease((f - 0.16) / 0.24) * (1 - ease((f - 0.62) / 0.2))
  if (rib > 0) {
    const sx = bx - s * 0.08
    const sy = by + s * 0.08
    c.beginPath()
    c.moveTo(sx, sy)
    c.lineTo(sx + (tx - sx) * rib * 0.92, sy + (ty - sy) * rib * 0.92)
    c.stroke()
  }
  const pairs = small ? 1 : 3
  c.lineWidth = lw * 0.8
  c.globalAlpha = 0.85
  for (let k = 0; k < pairs; k++) {
    const u = small ? 0.5 : 0.3 + k * 0.2
    const v = ease((f - 0.34 - k * 0.07) / 0.12) * (1 - ease((f - 0.56 - (pairs - 1 - k) * 0.03) / 0.1))
    if (v <= 0) continue
    const px = bx + (tx - bx) * u
    const py = by + (ty - by) * u
    const vl = L * 0.24 * (1 - Math.abs(u - 0.5)) * v
    c.beginPath()
    c.moveTo(px + Math.cos(a - 0.75) * vl, py + Math.sin(a - 0.75) * vl)
    c.lineTo(px, py)
    c.lineTo(px + Math.cos(a + 0.75) * vl, py + Math.sin(a + 0.75) * vl)
    c.stroke()
  }
}

const REED_X = [0.36, 0.5, 0.64]
const REED_H = [0.34, 0.5, 0.64]
const REED_H_SMALL = [0.4, 0.58, 0.72]
const REED_BEND = [-1, 1, 1]

/** Three blades rise in turn like signal bars, sway, and sink in turn. */
export const drawReeds: DrawFn = (c, s, t) => {
  const f = (t % GROW_PERIOD) / GROW_PERIOD
  const small = s <= SMALL
  const base = s * 0.84
  const hs = small ? REED_H_SMALL : REED_H
  c.lineWidth = strokeWidth(s)
  c.globalAlpha = 0.3
  c.beginPath()
  c.moveTo(s * 0.22, base)
  c.lineTo(s * 0.78, base)
  c.stroke()
  for (let i = 0; i < 3; i++) {
    const g = ease((f - i * 0.1) / 0.24) * (1 - ease((f - 0.64 - i * 0.08) / 0.2))
    if (g < 0.01) continue
    const x = s * REED_X[i]
    const h = s * hs[i] * g
    const sway = Math.sin(t * 1.4 + i * 1.3) * s * 0.025 * g
    const tipx = x + REED_BEND[i] * s * 0.07 * g + sway
    const tipy = base - h
    c.globalAlpha = 1
    c.beginPath()
    c.moveTo(x, base)
    c.quadraticCurveTo(x, base - h * 0.6, tipx, tipy)
    c.stroke()
    // A seed head on the tall one.
    if (!small && i === 1 && g > 0.6) leaf(c, tipx, tipy, -Math.PI / 2 + 0.25, s * 0.13 * ease((g - 0.6) / 0.4), 1, 0.2, 0.16)
  }
}

export type PlantName =
  | 'sprout'
  | 'bloom'
  | 'tendril'
  | 'mycelium'
  | 'seedhead'
  | 'wreath'
  | 'dandelion'
  | 'leaf'
  | 'reeds'

export const PLANTS: Record<PlantName, DrawFn> = {
  sprout: drawSprout,
  bloom: drawBloom,
  tendril: drawTendril,
  mycelium: drawMycelium,
  seedhead: drawSeedhead,
  wreath: drawWreath,
  dandelion: drawDandelion,
  leaf: drawLeaf,
  reeds: drawReeds,
}

export const PLANT_NAMES: readonly PlantName[] = [
  'sprout',
  'bloom',
  'tendril',
  'mycelium',
  'seedhead',
  'wreath',
  'dandelion',
  'leaf',
  'reeds',
]

/**
 * What the app is waiting for, when it knows.
 * - `connecting`: connecting, opening a page, the app's boot, many things arriving (sounds, a library, a list)
 * - `creating`: making something new (a new Orbiter, a new world, a release)
 * - `waiting`: waiting on someone else (a payment, a sign-in, an email link)
 * - `orchidea`: Orchidea opening
 */
export type LoaderKind = 'connecting' | 'creating' | 'waiting' | 'orchidea'

export const PLANT_FOR_KIND: Record<LoaderKind, PlantName> = {
  connecting: 'seedhead',
  creating: 'sprout',
  waiting: 'tendril',
  orchidea: 'bloom',
}

let lastPlant: PlantName | null = null

/**
 * The plant for one appearance of a loader. With a kind, the kind's plant. Without one, a random
 * plant, never the one picked last. Call it once when the loader appears and keep the answer while
 * it shows: a new plant per loop is too much change.
 */
export function pickPlant(kind?: LoaderKind, random: () => number = Math.random): PlantName {
  if (kind) return PLANT_FOR_KIND[kind]
  const pool = lastPlant ? PLANT_NAMES.filter((p) => p !== lastPlant) : PLANT_NAMES
  lastPlant = pool[Math.min(pool.length - 1, Math.floor(random() * pool.length))]
  return lastPlant
}
