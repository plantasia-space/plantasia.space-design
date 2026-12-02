// Orchidea's orbs: Bud while it thinks, and one orb per kind of step. Every step orb speaks in
// characters (the Matrix set, the title font); lines stay only as quiet guides. Each has its own
// small design at 20 px, where the big one would not read.

import { BEAT, dot, ease, glyph, hashD, leaf, setFont, SMALL, strokeWidth, text, type DrawFn } from './paint'

/**
 * A closed bud on a stem that opens wider on each breath (one breath = four orchid heartbeats),
 * the centre petal slightly bigger, a small character changing at its heart on each beat.
 * `opened` 0..1 opens it fully: how a finished request ends.
 */
export function drawBud(c: CanvasRenderingContext2D, s: number, t: number, opened = 0): void {
  const o = ease(opened)
  const fillA = s <= SMALL ? 0.45 : 0.14
  const cx = s / 2
  const sw = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / (4 * BEAT))
  const beat = Math.max(0, Math.sin((t * 2 * Math.PI) / BEAT)) ** 6
  const base = s * 0.94
  const neck = s * 0.64
  const L = s * (0.46 + 0.04 * sw)
  const twist = Math.sin(t * 0.9) * 0.06
  c.lineWidth = strokeWidth(s)
  c.globalAlpha = 0.8
  c.beginPath()
  c.moveTo(cx, base)
  c.quadraticCurveTo(cx + s * 0.05, (base + neck) / 2, cx, neck)
  c.stroke()
  const spread = (0.14 + 0.5 * ease(sw)) * (1 - o) + 1.05 * o
  const side = L * (0.9 - 0.12 * sw) * (1 - 0.1 * o)
  const wf = 0.24 + 0.08 * sw + 0.08 * o
  leaf(c, cx, neck, -Math.PI / 2 - spread + twist, side, 0.85, wf, fillA)
  leaf(c, cx, neck, -Math.PI / 2 + spread + twist, side, 0.85, wf, fillA)
  leaf(c, cx, neck, -Math.PI / 2 + twist, L * 1.12, 1, 0.26 + 0.12 * sw + 0.06 * o, s <= SMALL ? 0.6 : 0.22)
  const tx = cx + Math.cos(-Math.PI / 2 + twist) * L * 0.5
  const ty = neck + Math.sin(-Math.PI / 2 + twist) * L * 0.5
  setFont(c, Math.max(5, s * 0.15) * (1 + 0.12 * beat * (1 - o)))
  text(c, glyph(11, o > 0.5 ? 0 : Math.floor(t / BEAT)), tx, ty, 0.5 + 0.5 * Math.max(beat, o))
}

const SCAN_X = [0.17, 0.5, 0.83]

/** Scan, a step that reads: a sweep reads across a disc of characters. Small: three read one by one. */
export const drawScan: DrawFn = (c, s, t) => {
  if (s <= SMALL) {
    const k = Math.floor(t * 3.2) % 4
    const settled = Math.floor((t * 3.2) / 4) * 3
    setFont(c, s * 0.48)
    for (let i = 0; i < 3; i++) {
      const ch = i === k ? glyph(i + 1, Math.floor(t * 16)) : glyph(i + 1, settled)
      text(c, ch, s * SCAN_X[i], s * 0.54, i === k ? 1 : i < k ? 0.6 : 0.22)
    }
    return
  }
  const n = 7
  const cell = s / n
  const ph = t / 2.4
  const pass = Math.floor(ph)
  const u = (ph - pass) * (n + 3) - 1.5
  const R = s / 2
  const rim = R - cell * 0.35
  const live = Math.floor(t * 16)
  setFont(c, cell * 0.9)
  for (let i = 0; i < n; i++) {
    const x = (i + 0.5) * cell
    const dd = i + 0.5 - u
    for (let j = 0; j < n; j++) {
      const y = (j + 0.5) * cell
      if (Math.hypot(x - R, y - R) > rim) continue
      if (Math.abs(dd) < 0.7) text(c, glyph(i * 31 + j, live), x, y, 1)
      else if (dd < 0) text(c, glyph(i * 31 + j, pass * 7 + 1), x, y, 0.22 + 0.6 * Math.max(0, 1 + dd / n))
      else text(c, glyph(i * 31 + j, pass * 7 - 6), x, y, 0.15)
    }
  }
  const lx = u * cell
  const h = Math.sqrt(Math.max(0, R * R - (lx - R) * (lx - R)))
  if (h > 0) {
    c.globalAlpha = 0.6
    c.lineWidth = 1
    c.beginPath()
    c.moveTo(lx, R - h)
    c.lineTo(lx, R + h)
    c.stroke()
  }
}

// A point on a unit circle (0), triangle (1) or square (2), `u` 0..1 around it, into ox/oy.
let ox = 0
let oy = 0
function outline(kind: number, u: number): void {
  if (kind === 0) {
    const a = -Math.PI / 2 + u * 2 * Math.PI
    ox = Math.cos(a)
    oy = Math.sin(a)
    return
  }
  const k = kind === 1 ? 3 : 4
  const off = kind === 1 ? -Math.PI / 2 : -Math.PI / 4
  const seg = Math.floor(u * k)
  const f = u * k - seg
  const a0 = off + (seg * 2 * Math.PI) / k
  const a1 = off + ((seg + 1) * 2 * Math.PI) / k
  ox = Math.cos(a0) + (Math.cos(a1) - Math.cos(a0)) * f
  oy = Math.sin(a0) + (Math.sin(a1) - Math.sin(a0)) * f
}

// The shape between outlines `k` and the next, morphed by `m`, at `u`, into px/py.
let px = 0
let py = 0
function shapeAt(k: number, m: number, u: number, cx: number, R: number): void {
  outline(k, u)
  const x0 = ox
  const y0 = oy
  outline((k + 1) % 3, u)
  px = cx + R * (x0 + (ox - x0) * m)
  py = cx + R * (y0 + (oy - y0) * m)
}

/** Shape, a step that changes something: characters take circle, triangle, square. Small: the outline alone. */
export const drawShape: DrawFn = (c, s, t) => {
  const ph = t / 2.2
  const cyc = Math.floor(ph)
  const k = cyc % 3
  let m = Math.max(0, (ph - cyc - 0.55) / 0.45)
  m = m * m * (3 - 2 * m)
  const cx = s / 2
  if (s <= SMALL) {
    const R = s * 0.36
    c.globalAlpha = 0.85
    c.lineWidth = 1.3
    c.beginPath()
    for (let q = 0; q <= 48; q++) {
      shapeAt(k, m, (q % 48) / 48, cx, R)
      if (q) c.lineTo(px, py)
      else c.moveTo(px, py)
    }
    c.stroke()
    return
  }
  const R = s * 0.37
  const n = 16
  const morphing = m > 0 && m < 1
  const seed = morphing ? Math.floor(t * 16) : cyc * 5 + (m >= 1 ? 1 : 0)
  setFont(c, Math.max(7, s * 0.14))
  for (let i = 0; i < n; i++) {
    shapeAt(k, m, i / n, cx, R)
    text(c, glyph(i, seed), px, py, morphing ? 1 : 0.72)
  }
}

const COMPOSE_X = [0.2, 0.52]

/** Compose, a step that makes something new: characters written around a ring, each settling. Small: two characters and a cursor. */
export const drawCompose: DrawFn = (c, s, t) => {
  if (s <= SMALL) {
    const st = 0.42
    const P = 2 * st + 1.1
    const cyc = Math.floor(t / P)
    const k = Math.floor((t % P) / st)
    setFont(c, s * 0.48)
    for (let i = 0; i < 2; i++) {
      if (i < k) text(c, glyph(i + 3, cyc), s * COMPOSE_X[i], s * 0.54, 0.85)
      else if (i === k) text(c, glyph(i + 3, Math.floor(t * 18)), s * COMPOSE_X[i], s * 0.54, 0.55)
    }
    if (Math.floor(t * 2.4) % 2 === 0 || k < 2) {
      const cxp = k >= 2 ? 0.84 : COMPOSE_X[k] + 0.32
      c.globalAlpha = 0.9
      c.fillRect(s * Math.min(cxp, 0.84) - 1, s * 0.3, Math.max(1.5, s * 0.08), s * 0.46)
    }
    return
  }
  const n = 10
  const step = 0.26
  const hold = 1.0
  const P = n * step + hold
  const tc = t % P
  const cyc = Math.floor(t / P)
  const k = Math.floor(tc / step)
  const R = s * 0.37
  const fs = s * 0.17
  const settledA = k >= n ? 0.15 + 0.8 * (1 - (tc - n * step) / hold) : 0.9
  setFont(c, fs)
  for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / n
    const x = s / 2 + R * Math.cos(ang)
    const y = s / 2 + R * Math.sin(ang)
    if (i < k) text(c, glyph(i, cyc * 13), x, y, settledA)
    else if (i > k) dot(c, x, y, Math.max(0.8, s / 80), 0.22)
  }
  // The character being written, a little bigger, last so the font changes once.
  if (k < n) {
    const ang = -Math.PI / 2 + (k * 2 * Math.PI) / n
    setFont(c, fs * 1.15)
    text(c, glyph(k, Math.floor(t * 18)), s / 2 + R * Math.cos(ang), s / 2 + R * Math.sin(ang), 1)
  }
}

// Constellation's nodes and wires, reused every frame.
const NODES = new Float64Array(18)
const EDGES = new Uint8Array(72)

/** Constellation, loading conversations: characters wired together, a signal running between them. */
export const drawConstellation: DrawFn = (c, s, t) => {
  const small = s <= SMALL
  const cx = s / 2
  const n = small ? 4 : 9
  const R = s * 0.38
  const fs = small ? s * 0.3 : Math.max(7, s * 0.13)
  for (let i = 0; i < n; i++) {
    let a = (i * 2 * Math.PI) / n + (small ? Math.PI / 4 : hashD(i, 1) * 1.2)
    const rr = small ? R : R * (i % 3 === 0 ? 0.3 : 0.62 + 0.38 * hashD(i, 2))
    a += 0.18 * Math.sin(t * 0.55 + i * 1.7)
    NODES[i * 2] = cx + rr * Math.cos(a)
    NODES[i * 2 + 1] = cx + rr * Math.sin(a)
  }
  const thr = small ? R * 1.6 : R * 1.05
  let edges = 0
  c.lineWidth = 1
  for (let p = 0; p < n; p++) {
    for (let q = p + 1; q < n; q++) {
      const d = Math.hypot(NODES[p * 2] - NODES[q * 2], NODES[p * 2 + 1] - NODES[q * 2 + 1])
      if (d >= thr) continue
      EDGES[edges * 2] = p
      EDGES[edges * 2 + 1] = q
      edges++
      c.globalAlpha = (1 - d / thr) * 0.55 + 0.08
      c.beginPath()
      c.moveTo(NODES[p * 2], NODES[p * 2 + 1])
      c.lineTo(NODES[q * 2], NODES[q * 2 + 1])
      c.stroke()
    }
  }
  setFont(c, fs)
  for (let i = 0; i < n; i++) text(c, glyph(i + 70, Math.floor(t * 0.6 + hashD(i, 4) * 3)), NODES[i * 2], NODES[i * 2 + 1], 0.7)
  if (!edges) return
  const seg = Math.floor(t * 0.9)
  const e = Math.floor(hashD(seg, 7) * edges)
  const a = EDGES[e * 2]
  const b = EDGES[e * 2 + 1]
  const f = t * 0.9 - seg
  const x = NODES[a * 2] + (NODES[b * 2] - NODES[a * 2]) * f
  const y = NODES[a * 2 + 1] + (NODES[b * 2 + 1] - NODES[a * 2 + 1]) * f
  if (small) dot(c, x, y, 1.6, 1)
  else {
    setFont(c, fs * 1.1)
    text(c, glyph(3, Math.floor(t * 16)), x, y, 1)
  }
}

/** Breath, waiting for the person's OK: a ring of characters breathing in and out over 6 s. */
export const drawBreath: DrawFn = (c, s, t) => {
  const P = 6
  const b = 0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / P)
  const cx = s / 2
  if (s <= SMALL) {
    c.globalAlpha = 0.45 + 0.45 * b
    c.lineWidth = 1.2
    c.beginPath()
    c.arc(cx, cx, s * (0.22 + 0.16 * b), 0, 7)
    c.stroke()
    return
  }
  const n = 14
  const R = s * (0.24 + 0.13 * b)
  const seed = Math.floor(t / P) * 3 + (b > 0.5 ? 1 : 0)
  const alpha = 0.25 + 0.65 * b
  setFont(c, Math.max(7, s * 0.12))
  for (let i = 0; i < n; i++) {
    const a = (i * 2 * Math.PI) / n + t * 0.08
    text(c, glyph(i + 20, seed), cx + R * Math.cos(a), cx + R * Math.sin(a), alpha)
  }
}

export type StepOrbKind = 'scan' | 'shape' | 'compose' | 'constellation' | 'breath'

export const STEP_ORBS: Record<StepOrbKind, DrawFn> = {
  scan: drawScan,
  shape: drawShape,
  compose: drawCompose,
  constellation: drawConstellation,
  breath: drawBreath,
}

/** A capability's declared kind: it reads, it changes something, or it makes something new. */
export type CapabilityKind = 'query' | 'mutation' | 'generative'

/** The orb for a running step, by its capability's kind. */
export const stepOrbForCapability = (kind: CapabilityKind): StepOrbKind =>
  kind === 'query' ? 'scan' : kind === 'mutation' ? 'shape' : 'compose'

/**
 * Bud with an opening that eases: `setOpen(1)` opens it over a moment and it stays open,
 * `setOpen(0)` closes it again. Nothing appears or disappears. With a still frame it jumps.
 */
export function budFigure(open = 0): { draw: DrawFn; setOpen(value: number): void } {
  let target = open
  let current = open
  let last = -1
  return {
    draw(c, s, t) {
      const dt = last < 0 ? 0 : t - last
      last = t
      current = dt > 0 ? current + (target - current) * (1 - Math.exp(-dt / 0.28)) : target
      drawBud(c, s, t, current)
    },
    setOpen(value) {
      target = Math.max(0, Math.min(1, value))
    },
  }
}
