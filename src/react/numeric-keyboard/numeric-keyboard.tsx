"use client"

/**
 * NumericKeyboard — the on-screen numeric keypad (a faithful React port of
 * the vanilla `webaudio-numeric-keyboard` custom element). It restores precise numeric entry
 * for users WITHOUT a physical keyboard, and (in `interpolate` mode) a value-ramp: a duration
 * the entry is interpolated over.
 *
 * This component is pure presentation + a typed buffer. It owns no engine/parameter knowledge:
 * it reports the confirmed `{ targetValue, interpolationDuration }` to `onSubmit` and the actual
 * write (and any dimension-locked ramp) happens in the consuming app. Grid-tied duration presets
 * are passed IN already resolved to ms — the keypad just renders them.
 *
 * Mount one shared instance behind {@link NumericKeyboardProvider} and open it imperatively via
 * {@link useNumericKeyboard}.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

import { Slider } from '../arrow'
import { CornerButton } from '../corner-button'
import { Icon } from '../icons'
import { usePagedWindow } from '../use-paged-window'
import './numeric-keyboard.css'

// Monochrome slider visuals from design TOKENS: no brand/primary accent. Slots: filled track ;
// base track ; knob fill ; knob border ; - . `--accent` is the neutral emphasis colour, `--input`
// the muted track; both resolve live + per theme.
const SLIDER_COLORS = 'var(--accent);var(--input);var(--accent);var(--border);'

export interface NumericSubmitDetail {
  targetValue: number
  /** Milliseconds to ramp the value over. 0 = apply immediately (value-only). */
  interpolationDuration: number
}

/** A grid-tied duration preset — a beat-count label resolved to milliseconds by the consumer
 *  (which owns the tempo/meter). The keypad just renders `label` and applies `ms`. */
export interface DurationGridPreset {
  /** Display label, e.g. "1/4", "1 Bar". */
  label: string
  /** The grid step resolved to milliseconds at the current BPM/meter. */
  ms: number
}

export interface NumericKeyboardProps {
  /** Heading (the parameter's label/aria-label). */
  title?: string
  /** The value shown when the keypad opens (the parameter's current value). */
  value: number
  min?: number | null
  max?: number | null
  /** The parameter's step (drives the min→max value slider's granularity). */
  step?: number
  /** The parameter's EQUILIBRIUM (reset) value — distinct from the current value: the
   *  value the slider snaps to on double-click (e.g. 0 for the ±180 axes). Falls back to
   *  `min` when absent (the lib default). */
  defaultValue?: number
  /** Show the duration slider (a ramp target). False = a plain numeric entry. */
  interpolate?: boolean
  /** Seed the duration slider (seconds). The provider persists the last value across
   *  opens, so a ramp duration set on one control carries to the next. */
  initialDurationS?: number
  /** Report duration changes so the provider can remember them for the next open. */
  onDurationChange?: (seconds: number) => void
  /** Grid-tied duration presets, already resolved to ms by the consumer (which owns the
   *  voice's tempo/meter). Empty/absent = no preset row. */
  gridPresets?: DurationGridPreset[]
  /** Confirmed entry (↵ / Enter). The host applies it and closes the keypad. */
  onSubmit: (detail: NumericSubmitDetail) => void
  /** Dismiss without applying (overlay / Escape / close button). */
  onCancel: () => void
}

// The 4-column keypad, identical to the WAC layout. "0" spans two columns.
const KEYS = ['7', '8', '9', '⌦', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '↵'] as const
const MAX_DURATION_S = 30
// The duration presets show a fixed window at a time — the keypad is narrow in every context, so it
// always uses this windowed carousel (sliding one item per chevron press).
const PRESET_WINDOW = 4
const EMPTY_PRESETS: DurationGridPreset[] = []

function formatInitial(value: number): string {
  if (!Number.isFinite(value)) return '0'
  // Match the WAC output: the raw value as typed-back text, trimmed of trailing noise.
  return `${Number(value.toFixed(4))}`
}

export function NumericKeyboard({
  title,
  value,
  min,
  max,
  step,
  defaultValue,
  interpolate = false,
  initialDurationS = 0,
  onDurationChange,
  gridPresets,
  onSubmit,
  onCancel,
}: NumericKeyboardProps) {
  const [buffer, setBuffer] = useState<string>(() => formatInitial(value))
  // First digit/dot replaces the seeded value (WAC's hasStartedTyping); sign/backspace
  // edit it in place.
  const startedRef = useRef(false)

  // The min→max value slider is offered only when the parameter has a bounded range.
  const hasRange = typeof min === 'number' && typeof max === 'number' && max > min
  // Current numeric value (the slider position) = the typed buffer, clamped to range; a
  // half-typed buffer ("-", "") falls back to the seeded value.
  const numeric = parseFloat(buffer)
  const valueForSlider = hasRange
    ? Math.min(max, Math.max(min, Number.isFinite(numeric) ? numeric : value))
    : 0
  // A drag of the value slider IS an entry: write it to the buffer (it becomes the typed
  // value, replacing the seed).
  const setValueFromSlider = useCallback((v: number) => {
    startedRef.current = true
    setBuffer(formatInitial(v))
  }, [])
  // Seed from the remembered duration so a ramp length set on one control carries to the
  // next (WAC parity — the slider kept its value).
  const [durationS, setDurationS] = useState(initialDurationS)
  const setDuration = useCallback(
    (seconds: number) => {
      setDurationS(seconds)
      onDurationChange?.(seconds)
    },
    [onDurationChange],
  )

  // Which window of gridPresets is visible — the same `usePagedWindow` the consumer's own preset
  // rows use, so both carousels slide ONE item per chevron press, not a whole window's worth.
  const { visible: visiblePresets, canPrev: canPrevPreset, canNext: canNextPreset, prev: prevPreset, next: nextPreset } =
    usePagedWindow(gridPresets ?? EMPTY_PRESETS, PRESET_WINDOW)

  // Re-seed when the keypad is re-opened for a different control/value (the provider
  // remounts this with a fresh `value`, but guard anyway).
  useEffect(() => {
    setBuffer(formatInitial(value))
    startedRef.current = false
  }, [value])

  const submit = useCallback(() => {
    const target = parseFloat(buffer)
    onSubmit({
      targetValue: Number.isFinite(target) ? target : 0,
      interpolationDuration: interpolate ? durationS * 1000 : 0,
    })
  }, [buffer, durationS, interpolate, onSubmit])

  const processInput = useCallback(
    (input: string) => {
      if (input === '↵') {
        submit()
        return
      }
      setBuffer((prev) => {
        if (input === '⌦') {
          startedRef.current = true
          return prev.length > 1 ? prev.slice(0, -1) : '0'
        }
        if (input === '-') {
          return prev.startsWith('-') ? prev.slice(1) : `-${prev}`
        }
        if (input === '+') {
          return prev.replace('-', '')
        }
        // digit or "."
        if (!startedRef.current) {
          startedRef.current = true
          return input === '.' ? '0.' : input
        }
        if (input === '.' && prev.includes('.')) return prev // single decimal point
        return prev + input
      })
    },
    [submit],
  )

  // Physical keyboard while open — scoped to the dialog (NOT a document listener), so
  // it can't double-fire Enter against Radix's own focus handling.
  const onKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      const { key } = e
      if ((key >= '0' && key <= '9') || key === '.' || key === '-' || key === '+') {
        processInput(key)
        e.preventDefault()
      } else if (key === 'Backspace') {
        processInput('⌦')
        e.preventDefault()
      } else if (key === 'Enter') {
        e.preventDefault()
        e.stopPropagation()
        submit()
      } else if (key === 'Escape') {
        onCancel()
      }
    },
    [processInput, submit, onCancel],
  )

  const limits = useMemo(
    () => ({
      min: min == null ? 'N/A' : `${min}`,
      max: max == null ? 'N/A' : `${max}`,
    }),
    [min, max],
  )

  return (
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div className="ps-numkbd" onKeyDown={onKeyDown}>
      {title ? <div className="ps-numkbd__title">{title}</div> : null}

      <output className="ps-numkbd__output">{buffer}</output>

      {/* Value slider — drag across the parameter's min→max range to set the value the
          keypad will go to (complements precise keypad entry). Only when bounded. */}
      {hasRange ? (
        <Slider
          className="ps-numkbd__slider ps-numkbd__slider--value"
          direction="horz"
          min={min}
          max={max}
          // The parameter's real step when known; otherwise a fine 0.01 grid. NOT a
          // range-relative step like (max-min)/N — that misaligns the grid so the
          // equilibrium snaps to a near-but-wrong value (120 → 119.87, 0dB → 0.06).
          step={step && step > 0 ? step : 0.01}
          value={valueForSlider}
          // Double-click resets to the parameter's EQUILIBRIUM (e.g. 0 for the ±180 axes),
          // NOT the min — distinct from the current value the slider opens at.
          defaultValue={typeof defaultValue === 'number' ? defaultValue : undefined}
          colors={SLIDER_COLORS}
          pointerSize={16}
          aria-label="Target value"
          onValueChange={setValueFromSlider}
          onValueCommit={setValueFromSlider}
        />
      ) : null}

      <div className="ps-numkbd__limits">
        <span>Min: {limits.min}</span>
        <span>Max: {limits.max}</span>
      </div>

      <div className="ps-numkbd__grid">
        {KEYS.map((label) => {
          const isEnter = label === '↵'
          const className = `ps-numkbd__key${label === '0' ? ' ps-numkbd__key--double' : ''}${isEnter ? ' ps-numkbd__key--enter' : ''}`
          // ↵ commits AND closes the keypad — it must fire on the real CLICK, not pointerdown. If it
          // closed on pointerdown the button unmounts mid-gesture, and iOS then synthesizes a "ghost"
          // tap at the same point onto whatever control sits behind the (centered) keypad — the
          // inspector Param that opened it — which re-fires its onRequestEdit and REOPENS the keypad.
          // Committing on click keeps the whole tap on this button, so nothing passes through.
          if (isEnter) {
            return (
              <button key={label} type="button" className={className} onClick={() => processInput(label)}>
                {label}
              </button>
            )
          }
          return (
            <button
              key={label}
              type="button"
              className={className}
              // pointerdown (not click) keeps focus on the keypad so physical typing keeps working,
              // and avoids the 300ms tap delay on touch. Safe here: these keys never close the keypad,
              // so there is no mid-gesture unmount / ghost-tap passthrough.
              onPointerDown={(e) => {
                e.preventDefault()
                processInput(label)
              }}
            >
              {label}
            </button>
          )
        })}
      </div>

      {/* Interpolation time section — BELOW the numeric keyboard, after a divider. The
          keypad (the value to set) is primary; the ramp duration is the secondary control. */}
      {interpolate ? (
        <div className="ps-numkbd__interp">
          {gridPresets?.length ? (
            <div className="ps-numkbd__presets" role="group" aria-label="Grid-tied duration presets">
              {/* The same sliding-window carousel as the consumer's own preset rows (via the shared
                  `usePagedWindow`) — the chevrons are the design-lib CornerButton (icon-only,
                  ghost-at-rest is correct here, it's a momentary nav action), the values themselves
                  stay the keypad's own always-visible key style. */}
              <CornerButton
                layout="icon"
                icon={<ChevronLeft size={16} strokeWidth={1.6} />}
                aria-label="Earlier presets"
                disabled={!canPrevPreset}
                onClick={prevPreset}
              />
              {visiblePresets.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  className="ps-numkbd__preset"
                  onPointerDown={(e) => {
                    e.preventDefault()
                    setDuration(Math.min(preset.ms / 1000, MAX_DURATION_S))
                  }}
                >
                  {preset.label}
                </button>
              ))}
              <CornerButton
                layout="icon"
                icon={<ChevronRight size={16} strokeWidth={1.6} />}
                aria-label="Later presets"
                disabled={!canNextPreset}
                onClick={nextPreset}
              />
            </div>
          ) : null}
          <Slider
            className="ps-numkbd__slider"
            direction="horz"
            min={0}
            max={MAX_DURATION_S}
            step={0.01}
            value={durationS}
            colors={SLIDER_COLORS}
            // Absolute knob size (px) so the triangle stays legible at the keypad's row
            // height instead of the default 0.2×short-dim (≈tiny).
            pointerSize={16}
            aria-label="Interpolation duration (seconds)"
            onValueChange={setDuration}
            onValueCommit={setDuration}
          />
          <div className="ps-numkbd__interp-readout">
            {/* The same time icon as the legacy WAC keyboard (herbarium "time"), left of
                the duration value. */}
            <Icon name="time" className="ps-numkbd__time-icon" title="Interpolation time" />
            <span className="ps-numkbd__slider-value">{durationS.toFixed(2)}</span>
            <span>s</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}
