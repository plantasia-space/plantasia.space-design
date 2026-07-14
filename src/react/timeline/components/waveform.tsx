"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { decimatePeaks, selectPeakLevel, type PeakLevels } from '../peaks'

export interface WaveformProps extends Omit<React.ComponentProps<'svg'>, 'viewBox' | 'preserveAspectRatio'> {
  /** Normalized amplitudes in [0,1], one per sample column. Rendered mirrored about the centre line. */
  peaks: number[]
  /** Vertical fill fraction of the track height the peaks span (default 0.92). */
  amplitude?: number
  /**
   * Renderer. `svg` (default) draws one mirrored filled path — crisp, themed via `fill-*`, ideal for
   * short generative loops. `canvas` decimates to the measured pixel width (≥1 point/px, never more)
   * and is the perf path for long audio / deep zoom — the Peaks.js stand-in.
   */
  renderer?: 'svg' | 'canvas'
  /**
   * Optional pre-computed zoom pyramid ({@link buildPeakLevels}). When given, the canvas renderer
   * picks the coarsest level ≥ its pixel width before the final per-pixel decimation, so huge source
   * arrays don't get re-walked on every zoom tick. Ignored by the svg renderer (it stretches `peaks`).
   */
  levels?: PeakLevels
  /**
   * Canvas only: an explicit fill colour (any CSS colour). The svg renderer follows `fill-*` live, but
   * a canvas paints a baked colour — so pass the resolved token (e.g. the orbiter's Color A) here and
   * the canvas re-paints whenever it changes (theme rotation). Omitted → resolved from `currentColor`
   * once per draw (fine for a static palette, but won't follow a live theme swap on its own).
   */
  color?: string
}

/**
 * Waveform — a peaks array rendered as a single mirrored filled SVG path (crisp at any width via
 * `preserveAspectRatio="none"`), or, with `renderer="canvas"`, decimated to the pixel width and
 * drawn on a `<canvas>` for long-audio / deep-zoom perf. Pure presentation, token-colored
 * (`fill-primary` for svg, `currentColor` / `text-primary` for canvas) so it reads on any palette.
 * Stack two — a dimmed full-source one behind an accent region one — for the "region over source"
 * look (see {@link AudioClip}). The peaks come from the app's audio analysis; this only draws them.
 */
export function Waveform({ peaks, amplitude = 0.92, renderer = 'svg', levels, color, className, ...props }: WaveformProps) {
  return renderer === 'canvas' ? (
    <CanvasWaveform peaks={peaks} amplitude={amplitude} levels={levels} color={color} className={className} {...props} />
  ) : (
    <SvgWaveform peaks={peaks} amplitude={amplitude} className={className} {...props} />
  )
}

type SvgWaveformProps = { peaks: number[]; amplitude: number } & Omit<
  React.ComponentProps<'svg'>,
  'viewBox' | 'preserveAspectRatio'
>

/** SVG backend for {@link Waveform} — one mirrored filled path, stretched to any width. */
function SvgWaveform({ peaks, amplitude, className, ...props }: SvgWaveformProps) {
  const n = Math.max(1, peaks.length)
  // Build the filled path once per peaks/amplitude — not on every parent re-render (the timeline
  // re-renders often). Trace the top edge L→R, then the bottom edge R→L, and close into a filled area.
  const d = React.useMemo(() => {
    const mid = 50
    const span = mid * amplitude
    let out = ''
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, Math.min(1, peaks[i] ?? 0))
      out += `${i === 0 ? 'M' : 'L'}${i},${(mid - a * span).toFixed(2)} `
    }
    for (let i = n - 1; i >= 0; i--) {
      const a = Math.max(0, Math.min(1, peaks[i] ?? 0))
      out += `L${i},${(mid + a * span).toFixed(2)} `
    }
    return out + 'Z'
  }, [peaks, amplitude, n])

  return (
    <svg
      data-slot="waveform"
      viewBox={`0 0 ${n - 1 || 1} 100`}
      preserveAspectRatio="none"
      aria-hidden
      className={cn('block size-full fill-primary', className)}
      {...props}
    >
      <path d={d} />
    </svg>
  )
}

type CanvasWaveformProps = {
  peaks: number[]
  amplitude: number
  levels?: PeakLevels
  color?: string
  className?: string
} & Omit<React.ComponentProps<'svg'>, 'viewBox' | 'preserveAspectRatio' | 'className'>

/** Cap the backing-store side so a very wide/deep-zoom element never exceeds the browser's max canvas
 *  size (~16k–32k px, plus area limits) and render blank — past the cap we just drop resolution. */
const MAX_CANVAS_PX = 16384

/**
 * Canvas backend for {@link Waveform}. Measures itself with a ResizeObserver, picks a zoom level
 * near its width (when `levels` is given), decimates to ≈1 column/px, and draws the mirrored filled
 * shape at devicePixelRatio. Colour comes from the `color` prop, else the resolved `currentColor`, so
 * `text-*` utilities theme it the way `fill-*` themes the svg path. Requires a definitely-sized
 * container (like any canvas) — height must come from the parent, not the canvas's intrinsic size.
 */
function CanvasWaveform({ peaks, amplitude, levels, color, className, ...rest }: CanvasWaveformProps) {
  const ref = React.useRef<HTMLCanvasElement>(null)
  const lastSize = React.useRef({ w: 0, h: 0 })

  const draw = React.useCallback(() => {
    const canvas = ref.current
    if (!canvas) return
    const rect = canvas.getBoundingClientRect()
    const cssW = Math.max(1, rect.width)
    const cssH = Math.max(1, rect.height)
    lastSize.current = { w: Math.round(cssW), h: Math.round(cssH) }
    const dpr = (typeof window !== 'undefined' && window.devicePixelRatio) || 1
    // Backing store at dpr, but never past the browser's max canvas side (else it renders blank).
    const bw = Math.min(MAX_CANVAS_PX, Math.round(cssW * dpr))
    const bh = Math.min(MAX_CANVAS_PX, Math.round(cssH * dpr))
    canvas.width = bw
    canvas.height = bh
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    // Map CSS-pixel drawing coords into the (possibly capped) backing store.
    ctx.setTransform(bw / cssW, 0, 0, bh / cssH, 0, 0)
    ctx.clearRect(0, 0, cssW, cssH)

    // Pick the coarsest precomputed level still ≥ our width, then trim to ≈1 column/px.
    const cols = Math.max(1, Math.ceil(cssW))
    const source = levels ? selectPeakLevel(levels, cols) : peaks
    const data = decimatePeaks(source, cols)
    const n = data.length
    if (n === 0) return

    const mid = cssH / 2
    const span = mid * amplitude
    const xAt = (i: number) => (n > 1 ? (i / (n - 1)) * cssW : cssW / 2)
    const clamp = (v: number) => Math.max(0, Math.min(1, v))

    ctx.beginPath()
    for (let i = 0; i < n; i++) ctx[i === 0 ? 'moveTo' : 'lineTo'](xAt(i), mid - clamp(data[i]) * span)
    for (let i = n - 1; i >= 0; i--) ctx.lineTo(xAt(i), mid + clamp(data[i]) * span)
    ctx.closePath()
    ctx.fillStyle = color || getComputedStyle(canvas).color
    ctx.fill()
  }, [peaks, amplitude, levels, color])

  React.useLayoutEffect(() => {
    draw()
    const canvas = ref.current
    if (!canvas || typeof ResizeObserver === 'undefined') return
    // Only redraw on an actual size change — skip the redundant tick our own canvas.width write would
    // otherwise provoke, and the no-op ticks while data/colour redraws already ran via this effect.
    const ro = new ResizeObserver(() => {
      const r = canvas.getBoundingClientRect()
      if (Math.round(r.width) === lastSize.current.w && Math.round(r.height) === lastSize.current.h) return
      draw()
    })
    ro.observe(canvas)
    return () => ro.disconnect()
  }, [draw])

  return (
    <canvas
      ref={ref}
      data-slot="waveform"
      aria-hidden
      className={cn('block size-full text-primary', className)}
      {...(rest as React.ComponentProps<'canvas'>)}
    />
  )
}
