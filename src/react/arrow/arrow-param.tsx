"use client"

import * as React from "react"
import { cn } from "../utils"
import { type ArrowGateProps, type ArrowValueCallbacks, isInteractive } from "./types"
import { LockOverlay, gateClasses } from "./arrow-overlay"

export type ParamProps = {
  className?: string
  /** Readout treatment. `chip` (default) is the bordered black box of the synth UI. `ghost` drops the
   *  box and the fill so the NUMBER is the control — for a bar of borderless tools, where a chip reads
   *  as a form field wedged into the row. Ghost still shows a hover wash: the value is drag-to-adjust
   *  and click-to-type, and needs to say so. Colours follow the theme, not the synth's black. */
  variant?: "chip" | "ghost"
  id?: string
  name?: string
  value?: number
  defaultValue?: number
  min?: number
  max?: number
  step?: number
  precision?: number
  log?: boolean
  showInfinityAtMin?: boolean
  /** Allow click-to-type numeric entry. `false` = display-only entry (still
   *  adjustable by wheel/keys unless `readOnly`). For a true monitor, use
   *  `readOnly`. (Monitor = `Param readOnly`.) */
  editable?: boolean
  /**
   * Replace the built-in inline text editor with an EXTERNAL editor. When set (and
   * the control is interactive), a click/tap or Enter/Space calls this instead of
   * opening the inline `<input>` — e.g. an on-screen numeric keyboard for users
   * without a physical keyboard. Drag-to-adjust, wheel, and arrow-key stepping stay
   * live (it only swaps the text-entry affordance). No-op when readOnly/disabled/locked.
   */
  onRequestEdit?: () => void
  label?: React.ReactNode
  format?: (x: number) => string
  onChange?: (value: number) => void
  /**
   * Optional semicolon-separated colors for the value display.
   * Index mapping (five positions):
   * 0: text color
   * 1: background color
   * 2: border color
   * 3: reserved
   * 4: reserved
   * Example: "var(--color-foreground);var(--color-background);var(--color-border);#777;#555"
   */
  colors?: string
  /**
   * Render the built-in padlock glyph when `locked`. Defaults to `true`. Set `false` for a
   * small readout that sits beside a control already showing the lock (e.g. a numeric value
   * under its knob) — the `locked` dimming and non-interactive gating stay; only the redundant,
   * overlapping padlock is dropped.
   */
  showLockIcon?: boolean
} & ArrowGateProps &
  ArrowValueCallbacks &
  Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">

export function Param({
  className,
  variant = "chip",
  id,
  name,
  value,
  defaultValue,
  min = 0,
  max = 1,
  step = 0.01,
  precision = 2,
  log = false,
  showInfinityAtMin = true,
  editable = true,
  onRequestEdit,
  label,
  format,
  onChange,
  onValueChange,
  onValueCommit,
  commitIfUnchanged = false,
  readOnly = false,
  disabled = false,
  locked = false,
  showLockIcon = true,
  colors,
  ...rest
}: ParamProps) {
  // Param defaults to LIVE for wheel/key adjustment (do not force
  // it into the knob/slider release model). onValueCommit fires on drag release and
  // explicit numeric entry immediately, and for keyboard/wheel steps once the run
  // settles (debounced) — so hosts where preview ≠ commit never silently drop an edit.
  const canAdjust = isInteractive({ readOnly, disabled, locked })
  // An external editor (e.g. on-screen numeric keyboard) takes over text entry when
  // provided: the inline `<input>` is never opened; click/Enter/Space delegate to it.
  const requestEdit = canAdjust && onRequestEdit ? onRequestEdit : null
  // Inline text entry is suppressed while an external editor owns it.
  const canEdit = canAdjust && editable && !requestEdit
  const isControlled = value !== undefined
  const [internalValue, setInternalValue] = React.useState<number>(() => {
    if (isControlled) return value as number
    if (typeof defaultValue === "number") return defaultValue
    return min
  })
  const current = isControlled ? (value as number) : internalValue

  // editing state
  const [editing, setEditing] = React.useState(false)
  const [inputVal, setInputVal] = React.useState<string>("")
  const containerRef = React.useRef<HTMLDivElement | null>(null)
  const displayRef = React.useRef<HTMLDivElement | null>(null)
  const inputRef = React.useRef<HTMLInputElement | null>(null)

  // drag-to-adjust state (WAC param: grab a digit column → that place value is the
  // step; vertical drag changes by it; Shift = 10× finer). All mutable drag data
  // lives in a ref so the window listeners read fresh values.
  const [dragging, setDragging] = React.useState(false)
  const dragRef = React.useRef({ startX: 0, startY: 0, startVal: 0, step: 0.01, moved: false, last: 0 })
  // Set when a drag actually moved, so the trailing click doesn't open the editor.
  const justDraggedRef = React.useRef(false)

  const clamp = (v: number) => Math.min(max, Math.max(min, v))

  const applyStep = (v: number) => {
    if (!step || step <= 0) return v
    const snapped = Math.round((v - min) / step) * step + min
    // reduce FP noise
    const decimals = (step.toString().split(".")[1] || "").length
    return parseFloat(snapped.toFixed(Math.min(decimals, 6)))
  }

  const setValue = React.useCallback(
    (v: number, shouldFire = true, snap = true) => {
      // Drag-to-adjust passes snap=false so the digit-column granularity isn't
      // re-quantized to `step` (matches WAC: step drives display digits, not drag).
      const clamped = snap ? applyStep(clamp(v)) : clamp(v)
      if (!isControlled) setInternalValue(clamped)
      if (shouldFire) {
        onValueChange?.(clamped)
        onChange?.(clamped)
      }
      return clamped
    },
    [isControlled, onChange, onValueChange]
  )

  // display formatting
  const display = React.useMemo(() => {
    if (format) return format(current)
    if (log && showInfinityAtMin && current <= min) return "-∞"
    return Number.isFinite(current) ? current.toFixed(precision) : String(current)
  }, [current, format, log, showInfinityAtMin, min, precision])

  // parse colors (no canvas; CSS resolves var(...))
  const coltab = React.useMemo(() => {
    if (!colors) return [] as string[]
    const parts = colors.split(";").map(s => s.trim())
    while (parts.length < 5) parts.push("")
    return parts
  }, [colors])

  // commit: fire onValueCommit for a value confirmed via text entry / drag release
  const lastCommittedRef = React.useRef<number | undefined>(undefined)
  const pendingCommitRef = React.useRef<{ timer: ReturnType<typeof setTimeout>; value: number } | null>(null)
  const cancelPendingCommit = React.useCallback(() => {
    if (!pendingCommitRef.current) return
    clearTimeout(pendingCommitRef.current.timer)
    pendingCommitRef.current = null
  }, [])
  const fireCommit = React.useCallback(
    (v: number) => {
      // A direct commit supersedes any commit still waiting on the keyboard/wheel idle
      // timer — cancel it so a stale value can't re-commit afterwards.
      cancelPendingCommit()
      if (!onValueCommit) return
      if (!commitIfUnchanged && lastCommittedRef.current === v) return
      lastCommittedRef.current = v
      onValueCommit(v)
    },
    [onValueCommit, commitIfUnchanged, cancelPendingCommit]
  )
  const fireCommitRef = React.useRef(fireCommit)
  fireCommitRef.current = fireCommit
  // Keyboard steps and wheel ticks preview live, but they have no release/blur moment to hang a
  // commit on — commit once after a short idle instead, so a run of ticks lands as ONE commit.
  const KEY_WHEEL_COMMIT_MS = 250
  const scheduleCommit = React.useCallback(
    (v: number) => {
      cancelPendingCommit()
      pendingCommitRef.current = {
        value: v,
        timer: setTimeout(() => {
          pendingCommitRef.current = null
          fireCommitRef.current(v)
        }, KEY_WHEEL_COMMIT_MS),
      }
    },
    [cancelPendingCommit]
  )
  // Flush a pending keyboard/wheel commit on unmount so an in-flight edit isn't lost.
  React.useEffect(
    () => () => {
      const pending = pendingCommitRef.current
      if (!pending) return
      clearTimeout(pending.timer)
      pendingCommitRef.current = null
      fireCommitRef.current(pending.value)
    },
    []
  )

  // Double-click reset commits immediately (mirrors the Slider's reset) — it is a completed
  // edit, not a step in a run.
  const resetToDefault = React.useCallback(() => {
    const def = typeof defaultValue === "number" ? defaultValue : min
    fireCommit(setValue(def, true))
  }, [defaultValue, min, setValue, fireCommit])

  // Map the pointer's x within the box to the place value of the digit under it:
  // left = integer places (…100/10/1), the dot = 0.1, right = decimals (0.1/0.01…).
  const resolveDragStepSize = (clientX: number) => {
    const rect = displayRef.current?.getBoundingClientRect()
    const digits = precision
    if (!rect || rect.width <= 0 || !Number.isFinite(current)) return Math.pow(10, -digits)
    // Map x over the ACTUAL rendered number (incl. a leading '-' for negatives) so
    // the grabbed column lines up with what the user sees; the place-value formula
    // self-corrects because the sign shifts every digit one column right.
    const text = (current < 0 ? "-" : "") + Math.abs(current).toFixed(digits)
    const relativeX = Math.min(Math.max(clientX - rect.left, 0), rect.width)
    const charIndex = Math.min(
      text.length - 1,
      Math.max(0, Math.floor((relativeX / rect.width) * text.length))
    )
    const decimalIndex = text.indexOf(".")
    if (decimalIndex === -1 || charIndex < decimalIndex) {
      const integerDigits = decimalIndex === -1 ? text.length : decimalIndex
      const placeIndex = Math.min(charIndex, Math.max(integerDigits - 1, 0))
      return Math.pow(10, Math.max(integerDigits - placeIndex - 1, 0))
    }
    if (charIndex === decimalIndex) return 0.1
    return Math.pow(10, -(charIndex - decimalIndex))
  }

  const onPointerDown = (e: React.PointerEvent) => {
    // Clear any stale drag-flag (e.g. a prior drag released outside the box, so
    // its trailing click never fired) so this press starts clean.
    justDraggedRef.current = false
    if (!canAdjust || editing || e.button !== 0) return
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      startVal: current,
      step: resolveDragStepSize(e.clientX),
      moved: false,
      last: current,
    }
    setDragging(true)
  }

  // While dragging: vertical motion changes the value by the grabbed place value;
  // listen on window so it tracks anywhere and always ends on release. (No
  // preventDefault on pointerdown → native click/dblclick still drive edit/reset;
  // the box is `select-none` so text isn't selected mid-drag.)
  const DRAG_THRESHOLD_PX = 6
  const DRAG_PX_PER_STEP = 18
  const DRAG_PX_PER_STEP_FINE = 180
  React.useEffect(() => {
    if (!dragging) return
    const onMove = (e: PointerEvent) => {
      const d = dragRef.current
      const dx = e.clientX - d.startX
      const dy = d.startY - e.clientY
      if (!d.moved && (Math.abs(dx) >= DRAG_THRESHOLD_PX || Math.abs(dy) >= DRAG_THRESHOLD_PX)) {
        d.moved = true
        justDraggedRef.current = true
      }
      if (!d.moved) return
      const pxPerStep = e.shiftKey ? DRAG_PX_PER_STEP_FINE : DRAG_PX_PER_STEP
      const next = d.startVal + (dy / pxPerStep) * d.step
      // Round to the displayed precision so the emitted/committed value matches
      // the box text exactly (no hidden sub-display drift). The grabbed column is
      // always >= 10^-precision, so this preserves drag granularity.
      const rounded = Number(next.toFixed(Math.max(precision, 0)))
      d.last = setValue(rounded, true, false) // live, no step snap (digit-column granularity)
    }
    const onUp = () => {
      if (dragRef.current.moved) fireCommit(dragRef.current.last)
      setDragging(false)
    }
    window.addEventListener("pointermove", onMove, { passive: false })
    window.addEventListener("pointerup", onUp)
    window.addEventListener("pointercancel", onUp)
    window.addEventListener("blur", onUp)
    return () => {
      window.removeEventListener("pointermove", onMove)
      window.removeEventListener("pointerup", onUp)
      window.removeEventListener("pointercancel", onUp)
      window.removeEventListener("blur", onUp)
    }
    // refs hold mutable drag state; re-subscribe only on drag start/end
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging])

  // keyboard control
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (editing) return
    if (!canAdjust) return
    let handled = true
    const base = step || (max - min) / 100
    let inc = base
    if (e.shiftKey) inc *= 10
    if (e.altKey || e.metaKey) inc *= 0.1

    switch (e.key) {
      case "ArrowUp":
      case "ArrowRight":
        scheduleCommit(setValue(current + inc, true))
        break
      case "ArrowDown":
      case "ArrowLeft":
        scheduleCommit(setValue(current - inc, true))
        break
      case "PageUp":
        scheduleCommit(setValue(current + base * 5, true))
        break
      case "PageDown":
        scheduleCommit(setValue(current - base * 5, true))
        break
      case "Home":
        scheduleCommit(setValue(min, true))
        break
      case "End":
        scheduleCommit(setValue(max, true))
        break
      case "Enter":
      case " ":
        if (requestEdit) {
          requestEdit()
        } else if (canEdit) {
          setEditing(true)
          setInputVal(
            log && showInfinityAtMin && current <= min ? "" : String(current)
          )
          setTimeout(() => inputRef.current?.select(), 0)
        }
        break
      default:
        handled = false
    }
    if (handled) {
      e.preventDefault()
      e.stopPropagation()
    }
  }

  // wheel control
  const onWheel = (e: React.WheelEvent) => {
    if (!canAdjust) return
    e.preventDefault()
    const dir = e.deltaY < 0 ? 1 : -1
    const inc = step || (max - min) / 100
    scheduleCommit(setValue(current + dir * inc, true))
  }

  // click to edit (suppressed right after a drag — the trailing click isn't an edit)
  const onClick = () => {
    if (justDraggedRef.current) {
      justDraggedRef.current = false
      return
    }
    if (requestEdit) {
      requestEdit()
      return
    }
    if (!canEdit) return
    setEditing(true)
    setInputVal(
      log && showInfinityAtMin && current <= min ? "" : String(current)
    )
    setTimeout(() => inputRef.current?.select(), 0)
  }

  // commit/cancel edit
  const commit = () => {
    const parsed = parseFloat(inputVal)
    if (!isNaN(parsed)) {
      setValue(parsed, true)
      // mirror setValue's clamp+step so the committed value matches what's shown
      const committed = applyStep(clamp(parsed))
      fireCommit(committed)
    }
    setEditing(false)
  }
  const cancel = () => setEditing(false)

  React.useEffect(() => {
    if (!editing) return
    const onDocKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel()
    }
    document.addEventListener("keydown", onDocKey)
    return () => document.removeEventListener("keydown", onDocKey)
  }, [editing])

  const displayStyles: React.CSSProperties | undefined = React.useMemo(() => {
    if (!coltab.length) return undefined
    const style: React.CSSProperties = {}
    if (coltab[0]) style.color = coltab[0]
    if (coltab[1]) style.backgroundColor = coltab[1]
    if (coltab[2]) style.borderColor = coltab[2]
    return style
  }, [coltab])

  const inputStyles: React.CSSProperties | undefined = React.useMemo(() => {
    if (!coltab.length) return undefined
    const style: React.CSSProperties = {}
    if (coltab[0]) style.color = coltab[0]
    return style
  }, [coltab])

  return (
    <div
      ref={containerRef}
      data-slot="webaudio-param"
      id={id}
      role="spinbutton"
      aria-label={typeof label === "string" ? label : undefined}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={Number.isFinite(current) ? current : undefined}
      aria-readonly={readOnly || undefined}
      aria-disabled={disabled || locked || undefined}
      data-locked={locked || undefined}
      data-readonly={readOnly || undefined}
      tabIndex={canAdjust ? 0 : -1}
      className={cn(
        "relative inline-flex items-center gap-2",
        gateClasses({ readOnly, disabled, locked }),
        className
      )}
      onKeyDown={onKeyDown}
      onWheel={onWheel}
      onDoubleClick={canAdjust ? resetToDefault : undefined}
      {...rest}
    >
      <LockOverlay locked={showLockIcon && locked} disabled={disabled} />
      {label ? (
        <div className={cn("font-title text-center block mb-2")}>{label}</div>
      ) : null}

      <div
        ref={displayRef}
        data-slot="param-display"
        data-variant={variant}
        className={cn(
          "rounded px-2 py-1",
          "font-mono text-sm leading-none select-none touch-none",
          variant === "ghost"
            ? "border border-transparent bg-transparent text-foreground hover:bg-[color:color-mix(in_srgb,var(--foreground)_10%,transparent)]"
            : "border border-black/60 bg-black text-white shadow-sm hover:border-black/40",
          canAdjust ? "cursor-ns-resize" : "cursor-default"
        )}
        style={displayStyles}
        onPointerDown={onPointerDown}
        onClick={onClick}
      >
        {editing ? (
          <input
            ref={inputRef}
            name={name}
            type="text"
            inputMode="decimal"
            className={cn(
              "w-20 bg-transparent outline-none",
              // The chip is always black, so its text is always white. A ghost readout sits on the
              // host's own surface and must follow the theme.
              variant === "ghost" ? "text-foreground caret-current" : "text-white caret-white"
            )}
            style={inputStyles}
            value={inputVal}
            onChange={(e) => setInputVal(e.target.value)}
            onBlur={commit}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault()
                e.stopPropagation()
                commit()
              } else if (e.key === "Escape") {
                e.preventDefault()
                e.stopPropagation()
                cancel()
              }
            }}
            autoFocus
          />
        ) : (
          <span>{display}</span>
        )}
      </div>
    </div>
  )
}
