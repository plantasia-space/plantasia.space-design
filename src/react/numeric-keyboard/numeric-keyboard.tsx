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
import { ChevronDown } from 'lucide-react'

import { ActionButtonGroup } from '../action-button-group'
import { Slider, Switch } from '../arrow'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../dropdown-menu'
import { Icon } from '../icons'
import './numeric-keyboard.css'

// Monochrome slider visuals from design TOKENS: no brand/primary accent. Slots: filled track ;
// base track ; knob fill ; knob border ; - . `--accent` is the neutral emphasis colour, `--input`
// the muted track; both resolve live + per theme.
const SLIDER_COLORS = 'var(--accent);var(--input);var(--accent);var(--border);'

export interface NumericSubmitDetail {
  targetValue: number
  /** Milliseconds to ramp the value over. 0 = apply immediately (value-only). */
  interpolationDuration: number
  /** The source rows as confirmed, for the provider to remember. */
  rows: KeypadRows
}

/** A grid-tied duration preset — a beat-count label resolved to milliseconds by the consumer
 *  (which owns the tempo/meter). The keypad just renders `label` and applies `ms`. */
export interface DurationGridPreset {
  /** Display label, e.g. "1/4", "1 Bar". */
  label: string
  /** The grid step resolved to milliseconds at the current BPM/meter. */
  ms: number
}

/** One choice of a list source, already in its target's unit (the glide's: milliseconds). */
export interface KeypadSourceOption {
  label: string
  value: number
}

/**
 * Where a target's number can come from, besides typing it. The consumer owns its meaning and its
 * conversion into the target's unit; the keypad only shows it and applies what it gives.
 *
 * A source is either a LIST (`options`, e.g. musical lengths: the row shows a menu of them), ONE
 * value (`resolve`, e.g. a rate: the row shows the source's name, and ◀ ▶ when `stepFactor` is set),
 * or a TAP pad (`tap`, e.g. tap tempo: the row shows a pad to tap in time).
 */
export interface KeypadSource {
  /** Stable key, unique within its row. */
  id: string
  label: string
  /** Icon name (see `<Icon>`) for the row's selector. */
  icon?: string
  options?: KeypadSourceOption[]
  /** The source's value for a target that holds `current` now (so it can land near it). Null = none. */
  resolve?: (current: number) => number | null
  /** A short readout beside the name, e.g. the source's own rate. */
  detail?: string
  /** ◀ ▶ divide / multiply the target by this (2 = an octave). Steps that leave the range do nothing. */
  stepFactor?: number
  /** A tap pad: the target's value for the average time between taps, in ms (a tempo: 60000 / ms).
   *  Null = none. The second tap gives the first number; a pause of {@link TAP_RESET_MS} starts over. */
  tap?: (intervalMs: number) => number | null
}

export interface NumericKeyboardLabels {
  /** The glide row's musical source. Default "Musical". */
  musical?: string
  /** A list source's menu before a choice is made. Default "Length". */
  length?: string
  /** The value row's selector (accessible name). Default "Value source". */
  valueSource?: string
  /** The glide row's selector (accessible name). Default "Glide source". */
  glideSource?: string
  /** Read out on a source whose number was then typed or dragged over. Default "overridden: tap to apply again". */
  overridden?: string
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
  /** The rows as a confirmed keypad left them (the provider's memory). A source this keypad doesn't
   *  offer is dropped; one that no longer gives the number on show comes back marked overridden. */
  initialRows?: Partial<KeypadRows>
  /** Grid-tied duration presets, already resolved to ms by the consumer (which owns the
   *  voice's tempo/meter). Empty/absent = no preset row. */
  gridPresets?: DurationGridPreset[]
  /** Sources for the VALUE, in the value's own unit: a row under the display. Empty/absent = no row. */
  valueSources?: KeypadSource[]
  /** More sources for the GLIDE (milliseconds), after the musical lengths built from `gridPresets`. */
  glideSources?: KeypadSource[]
  /** Portal target for the keypad's own menus (the same themed scope the keypad renders in). */
  container?: HTMLElement | null
  /** Localized words for the source row (English defaults). */
  labels?: NumericKeyboardLabels
  /** Confirmed entry (↵ / Enter). The host applies it and closes the keypad. */
  onSubmit: (detail: NumericSubmitDetail) => void
  /** Dismiss without applying (overlay / Escape / close button). */
  onCancel: () => void
}

// The 4-column keypad, identical to the WAC layout. "0" spans two columns.
const KEYS = ['7', '8', '9', '⌦', '4', '5', '6', '-', '1', '2', '3', '+', '0', '.', '↵'] as const
/** The glide slider's top, in seconds: a glide source lands at or under it. */
export const MAX_GLIDE_S = 30
const MAX_DURATION_S = MAX_GLIDE_S
/** The glide row's musical source, built from `gridPresets`. */
const MUSICAL_SOURCE = 'musical'
// The triangles read as the Cosmic LFO's ×½ / ×2: the theme's primary, pressed a shade lighter.
const KICK_COLORS = 'var(--primary);color-mix(in srgb, var(--primary) 50%, white)'

/** A pause this long between taps starts a new count. */
export const TAP_RESET_MS = 2000
/** How many of the latest gaps between taps are averaged. */
const TAP_GAPS = 4

/** A source row's state: the source that last fed its target, the list choice it gave, and whether
 *  the user has typed or dragged over it since. The provider keeps it between opens. */
export interface KeypadRowState {
  id: string | null
  option: string | null
  overridden: boolean
}
type RowState = KeypadRowState

/** Each row's state, as reported to (and restored from) the provider. */
export interface KeypadRows {
  value: KeypadRowState
  glide: KeypadRowState
}
const EMPTY_ROW: RowState = { id: null, option: null, overridden: false }
/**
 * A remembered row, checked against this keypad: dropped when its source isn't offered here, and
 * marked overridden when that source no longer gives the number on show (another tempo, a ramp
 * under way, a body that moved, a parameter that rounded it).
 */
function restoreRow(row: RowState | undefined, sources: KeypadSource[], current: number): RowState {
  const source = row?.id ? sources.find((x) => x.id === row.id) : undefined
  if (!row || !source) return EMPTY_ROW
  if (row.overridden) return row
  // A list source with no choice made claims no number; a tap pad never claims one (nothing to check).
  if (source.options && row.option == null) return row
  if (source.tap) return { ...row, overridden: false }
  const expected = source.options
    ? source.options.find((o) => o.label === row.option)?.value
    : source.resolve?.(current)
  const same = expected != null && Math.abs(expected - current) <= 1e-3 * Math.max(1, Math.abs(expected))
  return same ? row : { ...row, overridden: true }
}
/** Typing or dragging wins over the row's source; a row with none has nothing to mark. */
const overrideRow = (row: RowState): RowState => (row.id && !row.overridden ? { ...row, overridden: true } : row)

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
  initialRows,
  gridPresets,
  valueSources,
  glideSources,
  container,
  labels,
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
  // Each target's source row: which source fed it, and whether the user has since typed or dragged
  // over it (last action wins; the row keeps the source on show, marked, so a tap applies it again).
  // The glide's sources: the musical lengths first (from the grid presets), then the consumer's own.
  const glideRowSources = useMemo<KeypadSource[]>(() => {
    if (!interpolate) return []
    const musical: KeypadSource[] = gridPresets?.length
      ? [{
          id: MUSICAL_SOURCE,
          label: labels?.musical ?? 'Musical',
          icon: 'track-music',
          options: gridPresets.map((preset) => ({ label: preset.label, value: preset.ms })),
        }]
      : []
    return [...musical, ...(glideSources ?? [])]
  }, [interpolate, gridPresets, glideSources, labels?.musical])
  // Restored from the provider's memory (see restoreRow).
  const [valueRow, setValueRow] = useState<RowState>(() => restoreRow(initialRows?.value, valueSources ?? [], value))
  const [glideRow, setGlideRow] = useState<RowState>(() =>
    restoreRow(initialRows?.glide, glideRowSources, initialDurationS * 1000),
  )
  // A drag of the value slider IS an entry: write it to the buffer (it becomes the typed
  // value, replacing the seed).
  const setValueFromSlider = useCallback((v: number) => {
    startedRef.current = true
    setValueRow(overrideRow)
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
  // A dragged glide is the user's own length, no longer the source's.
  const dragDuration = useCallback(
    (seconds: number) => {
      setGlideRow(overrideRow)
      setDuration(seconds)
    },
    [setDuration],
  )

  // A slider's or a source's value IS an entry: it replaces the seed.
  const setEntry = useCallback(
    (v: number) => {
      if (!Number.isFinite(v)) return
      const lo = typeof min === 'number' ? min : -Infinity
      const hi = typeof max === 'number' ? max : Infinity
      startedRef.current = true
      setBuffer(formatInitial(Math.min(hi, Math.max(lo, v))))
    },
    [min, max],
  )
  // A source's number is a fresh seed, as on opening: the next digit starts a new number.
  const applySource = useCallback(
    (v: number) => {
      setEntry(v)
      startedRef.current = false
    },
    [setEntry],
  )
  const valueFits = (v: number) => !((typeof min === 'number' && v < min) || (typeof max === 'number' && v > max))
  const setGlideMs = (ms: number) => setDuration(Math.min(Math.max(ms, 0) / 1000, MAX_DURATION_S))
  const glideFits = (ms: number) => ms >= 0 && ms / 1000 <= MAX_DURATION_S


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
      rows: { value: valueRow, glide: glideRow },
    })
  }, [buffer, durationS, interpolate, onSubmit, valueRow, glideRow])

  const processInput = useCallback(
    (input: string) => {
      if (input === '↵') {
        submit()
        return
      }
      // A typed entry is the user's own number: the value row's source is now overridden.
      setValueRow(overrideRow)
      // Computed here, not in a state updater: it moves `startedRef`, and an updater may run twice.
      const prev = buffer
      let next: string
      if (input === '⌦') {
        startedRef.current = true
        next = prev.length > 1 ? prev.slice(0, -1) : '0'
      } else if (input === '-') {
        next = prev.startsWith('-') ? prev.slice(1) : `-${prev}`
      } else if (input === '+') {
        next = prev.replace('-', '')
      } else if (!startedRef.current) {
        // digit or "."
        startedRef.current = true
        next = input === '.' ? '0.' : input
      } else if (input === '.' && prev.includes('.')) {
        next = prev // single decimal point
      } else {
        next = prev + input
      }
      setBuffer(next)
    },
    [submit, buffer],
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

      {/* The value's source row, right under the number it sets. */}
      {valueSources?.length ? (
        <SourceRow
          sources={valueSources}
          state={valueRow}
          onState={setValueRow}
          current={Number.isFinite(numeric) ? numeric : value}
          apply={applySource}
          fits={valueFits}
          label={labels?.valueSource ?? 'Value source'}
          labels={labels}
          container={container}
        />
      ) : null}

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

      {/* Glide section — BELOW the numeric keyboard, after a divider. The keypad (the value to
          set) is primary; the glide (ramp) duration and the presets are secondary. */}
      {interpolate ? (
        <div className="ps-numkbd__interp">
          {/* The glide's source row, in the glide section: the musical lengths or a body, in seconds. */}
          {glideRowSources.length ? (
            <SourceRow
              sources={glideRowSources}
              state={glideRow}
              onState={setGlideRow}
              current={durationS * 1000}
              apply={setGlideMs}
              fits={glideFits}
              label={labels?.glideSource ?? 'Glide source'}
              labels={labels}
              container={container}
            />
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
            aria-label="Glide time (seconds)"
            onValueChange={dragDuration}
            onValueCommit={dragDuration}
          />
          <div className="ps-numkbd__interp-readout">
            {/* The same time icon as the legacy WAC keyboard (herbarium "time"), left of
                the duration value. */}
            <Icon name="time" className="ps-numkbd__time-icon" title="Glide time" />
            <span className="ps-numkbd__slider-value">{durationS.toFixed(2)}</span>
            <span>s</span>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/**
 * One target's source row, in the Cosmic LFO panel's grammar: an icon selector, then what the source
 * offers — a menu for a list source, or its name (◀ ▶ around it when it steps) for a one-value source.
 * Overridden, the name dims and carries a mark; tapping it (or choosing again) applies the source again.
 */
function SourceRow({
  sources,
  state,
  onState,
  current,
  apply,
  fits,
  label,
  labels,
  container,
}: {
  sources: KeypadSource[]
  state: RowState
  onState: (state: RowState) => void
  /** The target's value now, in its unit. */
  current: number
  apply: (value: number) => void
  fits: (value: number) => boolean
  label: string
  labels?: NumericKeyboardLabels
  container?: HTMLElement | null
}) {
  // A row nothing has fed yet shows its first source, so its pad, menu or name is there to use. Only
  // on show: the state stays empty (nothing to mark, nothing remembered) until the source gives a number.
  const source = sources.find((s) => s.id === state.id) ?? sources[0] ?? null
  const options = useMemo(
    () => sources.map((s) => ({ value: s.id, label: s.label, icon: s.icon ? <Icon name={s.icon} /> : undefined })),
    [sources],
  )
  const pick = (id: string) => {
    const next = sources.find((s) => s.id === id)
    if (!next) return
    // A list source waits for a choice, a tap pad for taps: picking it again keeps its state.
    if (next.options || next.tap) {
      if (id !== state.id) onState({ id, option: null, overridden: false })
      return
    }
    // A one-value source lands at once; one that gives no number changes nothing.
    const v = next.resolve?.(current)
    if (v == null || !Number.isFinite(v)) return
    apply(v)
    onState({ id, option: null, overridden: false })
  }
  const choose = (option: KeypadSourceOption) => {
    if (!source) return
    apply(option.value)
    onState({ id: source.id, option: option.label, overridden: false })
  }
  // A step that would leave the range does nothing: clamping would land off the source's step (an
  // octave, for a tempo) and lose what the triangles promise.
  const step = (factor: number) => {
    const next = current * factor
    if (fits(next)) apply(next)
  }
  const overriddenWord = labels?.overridden ?? 'overridden: tap to apply again'
  const factor = source?.stepFactor
  // The tap pad's recent taps (ms timestamps); a long pause starts over.
  const tapsRef = useRef<number[]>([])
  const tap = (convert: (intervalMs: number) => number | null) => {
    const now = performance.now()
    const last = tapsRef.current[tapsRef.current.length - 1]
    const taps = last != null && now - last <= TAP_RESET_MS ? [...tapsRef.current, now] : [now]
    tapsRef.current = taps.slice(-(TAP_GAPS + 1))
    const kept = tapsRef.current
    if (kept.length < 2) return
    const v = convert((kept[kept.length - 1] - kept[0]) / (kept.length - 1))
    if (v == null || !Number.isFinite(v)) return
    apply(v)
    if (source) onState({ id: source.id, option: null, overridden: false })
  }

  return (
    <div className={`ps-numkbd__source-row${state.overridden ? ' ps-numkbd__source-row--overridden' : ''}`}>
      <ActionButtonGroup
        options={options}
        // Always controlled: '' (no source yet) matches nothing, where undefined would let the group
        // default to its first entry and swallow a pick of it.
        value={source?.id ?? ''}
        showSelectedAsIcon
        placement="top"
        align="center"
        aria-label={label}
        // Every pick, the current source's too: picking it again applies it again.
        onTrigger={pick}
        container={container}
      />
      <div className="ps-numkbd__source-mode">
        {!source ? null : source.tap ? (
          <button
            type="button"
            className="ps-numkbd__tap"
            aria-label={source.label}
            // Pointer down, not click: a tap lands when the finger does, so the tempo follows the hand.
            // and the focus stays where it was (as on the digit keys), so typing still reaches the keypad.
            onPointerDown={(e) => {
              if (e.button !== 0) return
              e.preventDefault()
              tap(source.tap!)
            }}
            // Keyboard: Space / Enter press the button (detail 0); a pointer's click was counted on down.
            onClick={(e) => {
              if (e.detail === 0) tap(source.tap!)
            }}
            // Focused by Tab: Enter / Space tap (not ↵), once per press; every other key types as usual.
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return
              e.stopPropagation()
              if (e.repeat) e.preventDefault()
            }}
          >
            {source.label}
            {source.detail ? <span className="ps-numkbd__source-detail">{source.detail}</span> : null}
          </button>
        ) : source.options ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                className="ps-numkbd__grid-pick"
                aria-label={state.overridden ? `${source.label}, ${overriddenWord}` : source.label}
              >
                <span>{state.option ?? labels?.length ?? 'Length'}</span>
                <ChevronDown size={14} strokeWidth={1.8} aria-hidden="true" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent side="top" align="center" container={container}>
              {source.options.map((option) => (
                <DropdownMenuItem key={option.label} onSelect={() => choose(option)}>
                  {option.label}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <>
            {factor ? (
              <Switch
                kind="kick"
                direction="left"
                colors={KICK_COLORS}
                className="ps-numkbd__kick"
                aria-label={`÷${factor}`}
                onTrigger={() => step(1 / factor)}
              />
            ) : null}
            <button
              type="button"
              className="ps-numkbd__source-value"
              aria-label={state.overridden ? `${source.label}, ${overriddenWord}` : source.label}
              title={state.overridden ? overriddenWord : undefined}
              onClick={() => pick(source.id)}
            >
              {source.label}
              {source.detail ? <span className="ps-numkbd__source-detail">{source.detail}</span> : null}
            </button>
            {factor ? (
              <Switch
                kind="kick"
                direction="right"
                colors={KICK_COLORS}
                className="ps-numkbd__kick"
                aria-label={`×${factor}`}
                onTrigger={() => step(factor)}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  )
}
