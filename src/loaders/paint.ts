// The shared drawing standard for the loaders and the orbs: one line width, one loop, the
// character set, and the few helpers every figure is made of.
//
// Kept light: a frame sets the ink once (fill and stroke, `prepare`), and figures change only
// `globalAlpha` per line or character. Nothing allocates per frame.

/** An ink colour resolved to RGB, with its CSS string. */
export interface Ink {
  r: number
  g: number
  b: number
  css: string
}

/**
 * A figure: draws one frame at `t` seconds into a square canvas of `size` CSS px. The context
 * comes `prepare`d: fill and stroke in the ink, text centred. A figure sets `globalAlpha`,
 * `lineWidth` and the font (`setFont`) itself.
 */
export type DrawFn = (ctx: CanvasRenderingContext2D, size: number, t: number) => void

/** One loop of every loader, in seconds. Each loop ends where it began, so any can follow any. */
export const GROW_PERIOD = 5.6

/** The orchid's heartbeat, in seconds. Bud breathes once every four beats. */
export const BEAT = 0.9

/** Every line in the family: thin, and still a line at 16 px. */
export const strokeWidth = (size: number): number => Math.max(0.75, size / 85)

/** At this size and below a figure switches to its own small design. */
export const SMALL = 24

export const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x)

export const ease = (x: number): number => {
  x = clamp01(x)
  return x * x * (3 - 2 * x)
}

/** A stable 0..1 value for a pair of numbers: what keeps a figure the same on every redraw. */
export const hashD = (a: number, b: number): number => {
  const h = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453
  return h - Math.floor(h)
}

/** The Matrix characters Entangled Worlds writes world text with. */
export const POOL =
  '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ∑π∞≈≠±•°§µΩøß✓★☆◆◇△▽■□●○αβγδεζηθλμξσφψω'

/** The character for a pair of numbers, always the same one. */
export const glyph = (a: number, b: number): string => POOL.charAt(Math.floor(hashD(a, b) * POOL.length))

// Only generic families: the face itself is the dashboard's title font, never one named here.
const GENERIC_FONT = 'ui-monospace, monospace'
let titleFont: string | null = null

/** The theme's title font, read from `--font-title` (cached once it is set). */
export function canvasFont(): string {
  if (titleFont) return titleFont
  if (typeof document === 'undefined') return GENERIC_FONT
  const v = getComputedStyle(document.documentElement).getPropertyValue('--font-title').trim()
  if (!v) return GENERIC_FONT
  titleFont = `${v}, ${GENERIC_FONT}`
  return titleFont
}

/** Forget the cached font, after a theme change. */
export function resetCanvasFont(): void {
  titleFont = null
}

/** Ready a context for one frame: the ink on fill and stroke, full alpha, text centred. */
export function prepare(c: CanvasRenderingContext2D, ink: Ink): void {
  c.globalAlpha = 1
  c.fillStyle = ink.css
  c.strokeStyle = ink.css
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineCap = 'round'
  c.lineJoin = 'round'
}

/** The title font at `fs` px. Set once per size in a frame, not per character. */
export function setFont(c: CanvasRenderingContext2D, fs: number): void {
  c.font = `${fs.toFixed(1)}px ${canvasFont()}`
}

/** One character, centred on (x, y), at alpha `a`, in the font last set. */
export function text(c: CanvasRenderingContext2D, ch: string, x: number, y: number, a: number): void {
  c.globalAlpha = a
  c.fillText(ch, x, y)
}

/** A filled dot. */
export function dot(c: CanvasRenderingContext2D, x: number, y: number, r: number, a: number): void {
  c.globalAlpha = a
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}

/** A leaf or petal from (x, y) along angle `a`: two curves, a light fill and the line. */
export function leaf(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  a: number,
  L: number,
  al: number,
  wf: number,
  fillA: number,
): void {
  if (L < 0.5) return
  const ex = x + Math.cos(a) * L
  const ey = y + Math.sin(a) * L
  const nx = -Math.sin(a) * L * wf
  const ny = Math.cos(a) * L * wf
  const mx = (x + ex) / 2
  const my = (y + ey) / 2
  c.beginPath()
  c.moveTo(x, y)
  c.quadraticCurveTo(mx + nx, my + ny, ex, ey)
  c.quadraticCurveTo(mx - nx, my - ny, x, y)
  c.globalAlpha = al * fillA
  c.fill()
  c.globalAlpha = al
  c.stroke()
}

let probe: CanvasRenderingContext2D | null | undefined
const inks = new Map<string, Ink>()

/** Any CSS colour (rgb, oklch, a named one) as an Ink, through a 1 px canvas; cached per colour. */
export function toInk(css: string): Ink {
  const known = inks.get(css)
  if (known) return known
  if (probe === undefined) {
    const cv = typeof document !== 'undefined' ? document.createElement('canvas') : null
    if (cv) cv.width = cv.height = 1
    probe = cv ? cv.getContext('2d', { willReadFrequently: true }) : null
  }
  let r = 136
  let g = 136
  let b = 136
  if (probe) {
    probe.clearRect(0, 0, 1, 1)
    probe.fillStyle = '#888'
    probe.fillStyle = css
    probe.fillRect(0, 0, 1, 1)
    const d = probe.getImageData(0, 0, 1, 1).data
    r = d[0]
    g = d[1]
    b = d[2]
  }
  const ink = { r, g, b, css: `rgb(${r},${g},${b})` }
  inks.set(css, ink)
  return ink
}

/** Forget the resolved colours, after a theme change. */
export function resetInks(): void {
  inks.clear()
}
