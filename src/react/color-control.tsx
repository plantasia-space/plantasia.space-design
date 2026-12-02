"use client"

import * as React from "react"

import { cn } from "./utils"
import { Label } from "./label"
import { ToggleGroup, ToggleGroupItem } from "./toggle-group"
// The alpha control is the brand/studio slider, NOT the radix Slider and NOT a hand-rolled one —
// one slider implementation across forms & studio (arrow). Its filled track is drawn in the
// current colour so the bar itself reads as "more colour = more opaque".
import { Slider as ArrowSlider } from "./arrow"
import { ValueSlider } from "./arrow/arrow-value-slider"
import {
  KELVIN_RANGE,
  hueStops,
  hueToRgb,
  kelvinStops,
  kelvinToRgb,
  makeColorPayload,
  parseColorWithAlpha,
  rgbToHex,
  shiftGreenMagenta,
  type ColorPayload,
} from "./color"

/**
 * ColorControl — the design system's colour picker (the library had none). Ported from the EW
 * studio `colorControl.js`: a native colour-swatch chip with a caption, plus an optional alpha
 * row driven by the arrow `Slider`. Controlled; emits the same `{ color, alpha, cssColor }`
 * payload as the vanilla control.
 *
 * The chip is a native `<input type="color">` (no headless colour primitive exists; native is the
 * faithful, accessible port). The arrow Slider has a single change channel (no distinct commit
 * event), so `onAlphaInput` and `onAlphaChange` both fire on each step.
 */
export interface HexColorControlProps {
  /** A colour as hex (the default). `"cct"` and `"hsi"` pick a light's colour instead. */
  mode?: "hex"
  label?: string
  /** Current colour as `#rrggbb` (or any CSS colour string — parsed). */
  value: string
  /** Current alpha 0..1. When omitted and `alphaEnabled`, derived from `value`. */
  alpha?: number
  /** Show the alpha row. Default false. */
  alphaEnabled?: boolean
  alphaLabel?: string
  /**
   * Drop the caption and keep only the swatch. For rows that already name the control beside it —
   * a caption stacked above one chip makes it the shortest thing in the row and the hardest to see.
   */
  hideLabel?: boolean
  /** Live colour drag. */
  onColorInput?: (payload: ColorPayload) => void
  /** Committed colour change. */
  onColorChange?: (payload: ColorPayload) => void
  /** Alpha drag (arrow slider fires on every step). */
  onAlphaInput?: (payload: ColorPayload) => void
  /** Alpha change (fires together with onAlphaInput — arrow slider has no separate commit). */
  onAlphaChange?: (payload: ColorPayload) => void
  className?: string
}

/** A light's colour temperature: kelvin, plus an optional green–magenta shift (−10 … +10). */
export interface CctValue {
  kelvin: number
  gm: number
}

/** A light's colour as hue (0–360°) and saturation (0–100 %). */
export interface HsiValue {
  hue: number
  saturation: number
}

/**
 * Picks a light's colour TEMPERATURE: a strip painted from warm to cool with the value on it, quick
 * presets, and an optional green–magenta slider.
 */
export interface CctColorControlProps {
  mode: "cct"
  label?: string
  hideLabel?: boolean
  kelvin: number
  /** Green–magenta shift, −10 (green) … +10 (magenta). Omit to leave the G/M row out. */
  gm?: number
  /** The temperature span, in kelvin. Default 2300–10000 K. */
  range?: readonly [number, number]
  /** One-tap temperatures, in kelvin. Default 3200, 5600 and 6500 K; an empty list hides them. */
  presets?: readonly number[]
  /** Visible words, for the host's language. */
  labels?: { temperature?: string; gm?: string }
  /** Live, on every step. */
  onValueChange?: (value: CctValue) => void
  /** Once, when a drag, key, preset or typed value ends. */
  onValueCommit?: (value: CctValue) => void
  disabled?: boolean
  className?: string
}

/**
 * Picks a light's colour as HUE and SATURATION: a wheel (hue around, saturation out from the white
 * centre) with a hue strip and a saturation strip under it, each with its value.
 */
export interface HsiColorControlProps {
  mode: "hsi"
  label?: string
  hideLabel?: boolean
  hue: number
  /** 0–100 %. */
  saturation: number
  /** Visible words, for the host's language. */
  labels?: { hue?: string; saturation?: string }
  onValueChange?: (value: HsiValue) => void
  onValueCommit?: (value: HsiValue) => void
  disabled?: boolean
  className?: string
}

export type ColorControlProps = HexColorControlProps | CctColorControlProps | HsiColorControlProps

/** The colour a CCT value looks like, as `#rrggbb`. */
export function cctColor({ kelvin, gm }: CctValue): string {
  return rgbToHex(shiftGreenMagenta(kelvinToRgb(kelvin), gm))
}

/** The colour an HSI value looks like at full intensity, as `#rrggbb`. */
export function hsiColor({ hue, saturation }: HsiValue): string {
  return rgbToHex(hueToRgb(hue, saturation / 100))
}

const DEFAULT_PRESETS = [3200, 5600, 6500] as const
const GM_STOPS = ["#4fbf5a", "#f2f2f2", "#d65bd0"] as const
const HUE_STOPS = hueStops()

/** The picker's header: what it is called and a swatch of what it shows now. */
function PickerHeader({ label, hideLabel, color }: { label: string; hideLabel?: boolean; color: string }) {
  return (
    <div className="col-span-2 flex items-center gap-2">
      <span
        data-slot="color-control-swatch"
        aria-hidden="true"
        className="size-5 shrink-0 rounded-sm"
        style={{ background: color }}
      />
      {hideLabel ? null : <span className="text-[11px] text-muted-foreground">{label}</span>}
    </div>
  )
}

/** A picker's rows share ONE grid, so every slider starts where the longest name ends, in any language. */
const PICKER_GRID = "grid min-w-0 grid-cols-[minmax(2.5rem,auto)_minmax(0,1fr)] items-center gap-2"

/** One labelled slider row of a picker: the name, then the painted slider with its editable value. */
function PickerRow({ name, children }: { name: string; children: React.ReactNode }) {
  return (
    <>
      <span className="truncate text-[11px] text-muted-foreground">{name}</span>
      {children}
    </>
  )
}

function CctPicker({
  label = "Temperature",
  hideLabel,
  kelvin,
  gm,
  range = KELVIN_RANGE,
  presets = DEFAULT_PRESETS,
  labels,
  onValueChange,
  onValueCommit,
  disabled,
  className,
}: CctColorControlProps) {
  const [lo, hi] = range
  // One draft for the whole picker, so the swatch follows a drag even when the host writes the
  // value back only on commit; a new value from the host re-syncs it.
  const [draft, setDraft] = React.useState<CctValue>({ kelvin, gm: gm ?? 0 })
  React.useEffect(() => setDraft({ kelvin, gm: gm ?? 0 }), [kelvin, gm])
  const stops = React.useMemo(() => kelvinStops(lo, hi), [lo, hi])
  const live = (next: CctValue) => {
    setDraft(next)
    onValueChange?.(next)
  }
  const commit = (next: CctValue) => {
    setDraft(next)
    onValueCommit?.(next)
  }
  const temperature = labels?.temperature ?? "CCT"
  return (
    <div data-slot="color-control" data-mode="cct" className={cn(PICKER_GRID, className)}>
      <PickerHeader label={label} hideLabel={hideLabel} color={cctColor(draft)} />
      <PickerRow name={temperature}>
        <ValueSlider
          label={temperature}
          value={draft.kelvin}
          min={lo}
          max={hi}
          step={50}
          defaultValue={5600}
          format={(k) => `${Math.round(k)}K`}
          paramClassName="w-16"
          trackColors={stops}
          disabled={disabled}
          onValueChange={(k) => live({ ...draft, kelvin: k })}
          onValueCommit={(k) => commit({ ...draft, kelvin: k })}
        />
      </PickerRow>
      {presets.length > 0 && (
        <ToggleGroup
          type="single"
          size="sm"
          fit="wrap"
          aria-label={temperature}
          className="col-start-2"
          disabled={disabled}
          value={String(Math.round(draft.kelvin))}
          // Pressing the preset already on changes nothing: a temperature is never "none".
          onValueChange={(k) => { if (k) commit({ ...draft, kelvin: Number(k) }) }}
        >
          {presets.map((k) => (
            <ToggleGroupItem key={k} value={String(k)} data-slot="color-control-preset" className="gap-1.5 tabular-nums">
              <span aria-hidden="true" className="size-2.5 rounded-full" style={{ background: cctColor({ kelvin: k, gm: 0 }) }} />
              {k}K
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      )}
      {gm !== undefined && (
        <PickerRow name={labels?.gm ?? "G/M"}>
          <ValueSlider
            label={labels?.gm ?? "G/M"}
            value={draft.gm}
            min={-10}
            max={10}
            step={1}
            defaultValue={0}
            trackColors={GM_STOPS}
            disabled={disabled}
            onValueChange={(v) => live({ ...draft, gm: v })}
            onValueCommit={(v) => commit({ ...draft, gm: v })}
          />
        </PickerRow>
      )}
    </div>
  )
}

/** Wheel size in px: big enough to aim at a hue, small enough to sit in a side panel. */
const WHEEL = 112

/** The hue/saturation wheel: hue clockwise from red at the right, saturation from the white centre out. */
function HueWheel({
  value,
  disabled,
  onChange,
  onCommit,
}: {
  value: HsiValue
  disabled?: boolean
  onChange: (v: HsiValue) => void
  onCommit: (v: HsiValue) => void
}) {
  const ref = React.useRef<HTMLDivElement | null>(null)
  const last = React.useRef(value)
  // Only a drag this wheel started counts: a touch is captured by the browser on its own, even
  // where the press was refused (a disabled wheel).
  const dragging = React.useRef(false)
  // Said only when the value moved: many pointer moves land on the same whole hue and saturation.
  const move = (e: React.PointerEvent) => {
    const next = read(e)
    if (next.hue === last.current.hue && next.saturation === last.current.saturation) return
    last.current = next
    onChange(next)
  }
  const read = (e: React.PointerEvent): HsiValue => {
    const box = ref.current!.getBoundingClientRect()
    const dx = e.clientX - (box.left + box.width / 2)
    const dy = e.clientY - (box.top + box.height / 2)
    const hue = Math.round(((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360)
    const saturation = Math.round(Math.min(1, Math.hypot(dx, dy) / (box.width / 2)) * 100)
    return { hue, saturation }
  }
  const angle = (value.hue * Math.PI) / 180
  const r = (value.saturation / 100) * (WHEEL / 2)
  return (
    <div
      ref={ref}
      data-slot="color-control-wheel"
      aria-hidden="true"
      className={cn("relative shrink-0 touch-none rounded-full", disabled ? "opacity-50" : "cursor-crosshair")}
      style={{
        width: WHEEL,
        height: WHEEL,
        // Hue round the circle (0° at the right, clockwise, as the pointer reads it), white at the centre.
        background: `radial-gradient(closest-side, #fff, rgba(255,255,255,0)), conic-gradient(from 90deg, ${HUE_STOPS.join(", ")})`,
      }}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        dragging.current = true
        last.current = value
        move(e)
      }}
      onPointerMove={(e) => {
        if (dragging.current && e.currentTarget.hasPointerCapture(e.pointerId)) move(e)
      }}
      onPointerUp={(e) => {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId)
      }}
      // However the drag ends (released, cancelled, the capture taken away), the last value is the one kept.
      onLostPointerCapture={() => {
        if (!dragging.current) return
        dragging.current = false
        onCommit(last.current)
      }}
    >
      <span
        data-slot="color-control-wheel-handle"
        className="pointer-events-none absolute size-3 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.6)]"
        style={{
          left: WHEEL / 2 + Math.cos(angle) * r,
          top: WHEEL / 2 + Math.sin(angle) * r,
          transform: "translate(-50%, -50%)",
          background: hsiColor(value),
        }}
      />
    </div>
  )
}

function HsiPicker({
  label = "Colour",
  hideLabel,
  hue,
  saturation,
  labels,
  onValueChange,
  onValueCommit,
  disabled,
  className,
}: HsiColorControlProps) {
  const [draft, setDraft] = React.useState<HsiValue>({ hue, saturation })
  React.useEffect(() => setDraft({ hue, saturation }), [hue, saturation])
  const live = (next: HsiValue) => {
    setDraft(next)
    onValueChange?.(next)
  }
  const commit = (next: HsiValue) => {
    setDraft(next)
    onValueCommit?.(next)
  }
  const hueName = labels?.hue ?? "Hue"
  const satName = labels?.saturation ?? "Sat"
  const satStops = React.useMemo(() => [hsiColor({ hue: draft.hue, saturation: 0 }), hsiColor({ hue: draft.hue, saturation: 100 })], [draft.hue])
  return (
    <div data-slot="color-control" data-mode="hsi" className={cn(PICKER_GRID, className)}>
      <PickerHeader label={label} hideLabel={hideLabel} color={hsiColor(draft)} />
      <div className="col-span-2 flex justify-center">
        <HueWheel value={draft} disabled={disabled} onChange={live} onCommit={commit} />
      </div>
      <PickerRow name={hueName}>
        <ValueSlider
          label={hueName}
          value={draft.hue}
          min={0}
          max={360}
          step={1}
          format={(h) => `${Math.round(h)}°`}
          trackColors={HUE_STOPS}
          disabled={disabled}
          onValueChange={(h) => live({ ...draft, hue: h })}
          onValueCommit={(h) => commit({ ...draft, hue: h })}
        />
      </PickerRow>
      <PickerRow name={satName}>
        <ValueSlider
          label={satName}
          value={draft.saturation}
          min={0}
          max={100}
          step={1}
          format={(v) => `${Math.round(v)}%`}
          trackColors={satStops}
          disabled={disabled}
          onValueChange={(v) => live({ ...draft, saturation: v })}
          onValueCommit={(v) => commit({ ...draft, saturation: v })}
        />
      </PickerRow>
    </div>
  )
}

/**
 * ColorControl — the design system's colour picker. `mode` picks what is chosen: a hex colour
 * (default), a light's colour temperature (`"cct"`), or a light's hue and saturation (`"hsi"`).
 */
export function ColorControl(props: ColorControlProps) {
  if (props.mode === "cct") return <CctPicker {...props} />
  if (props.mode === "hsi") return <HsiPicker {...props} />
  return <HexPicker {...props} />
}

function HexPicker({
  label = "Color",
  value,
  alpha,
  alphaEnabled = false,
  alphaLabel = "Alpha",
  hideLabel = false,
  onColorInput,
  onColorChange,
  onAlphaInput,
  onAlphaChange,
  className,
}: HexColorControlProps) {
  const parsed = parseColorWithAlpha(value)
  const hex = parsed.hex
  const currentAlpha = alpha ?? parsed.alpha

  const fieldId = React.useId()

  return (
    <div
      data-slot="color-control"
      className={cn(
        "grid items-center gap-3",
        alphaEnabled ? "grid-cols-[1fr_2fr]" : "grid-cols-1",
        className
      )}
    >
      <div className="flex flex-col gap-1">
        {hideLabel ? null : (
          <Label htmlFor={fieldId} className="text-[11px] text-muted-foreground">
            {label}
          </Label>
        )}
        <input
          id={fieldId}
          type="color"
          data-slot="color-control-chip"
          value={hex}
          aria-label={label}
          onInput={(e) =>
            onColorInput?.(makeColorPayload((e.target as HTMLInputElement).value, currentAlpha))
          }
          onChange={(e) =>
            onColorChange?.(makeColorPayload((e.target as HTMLInputElement).value, currentAlpha))
          }
          className={cn(
            "w-full cursor-pointer rounded-sm border bg-muted p-0.5",
            hideLabel ? "h-8" : "h-6"
          )}
        />
      </div>

      {alphaEnabled && (
        <div className="flex items-center gap-2">
          <ArrowSlider
            aria-label={alphaLabel}
            min={0}
            max={1}
            step={0.01}
            value={currentAlpha}
            // 0: filled track (current colour) · 1: base track · 2/3: knob fill/stroke
            colors={`${hex};var(--muted);var(--foreground);var(--border);#555`}
            onValueChange={(v) => {
              const payload = makeColorPayload(hex, v)
              onAlphaInput?.(payload)
              onAlphaChange?.(payload)
            }}
            className="flex-1"
          />
          <span className="w-16 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">
            {alphaLabel} {Math.round(currentAlpha * 100)}%
          </span>
        </div>
      )}
    </div>
  )
}
