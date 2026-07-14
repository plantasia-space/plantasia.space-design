"use client"

/**
 * NumericKeyboardProvider + useNumericKeyboard.
 *
 * One shared on-screen keypad for a whole app shell — any numeric control opens it imperatively
 * via `useNumericKeyboard().open({ … })`; the provider renders the one {@link Dialog} instance and
 * routes the confirmed entry back to the caller's `onSubmit`.
 *
 * This provider is app-runtime agnostic (no engine, no tempo, no portal hook of its own): the two
 * things a consumer might localise — grid-tied duration presets and the themed portal container —
 * are passed IN on the `open()` request. The consuming app computes them (from its tempo/meter and
 * its per-surface theme container) and hands them over, so this stays pure presentation glue.
 *
 * The default context is a no-op `open`, so a control rendered OUTSIDE the provider (e.g. in a unit
 * test) simply has no keypad rather than throwing.
 */
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react'

import { Dialog, DialogContent, DialogTitle } from '../dialog'
import {
  NumericKeyboard,
  type NumericSubmitDetail,
  type DurationGridPreset,
} from './numeric-keyboard'

export interface NumericKeyboardRequest {
  /** Heading — the parameter's label/aria-label. */
  title?: string
  /** The control's current value (seeds the display). */
  value: number
  min?: number | null
  max?: number | null
  /** The control's step (granularity of the min→max value slider). */
  step?: number
  /** The control's equilibrium (reset) value — the value the slider snaps to on double-click. */
  defaultValue?: number
  /** Offer the ramp-duration slider (interpolated entry). */
  interpolate?: boolean
  /** Grid-tied duration presets, already resolved to ms by the consumer (the tempo/meter owner).
   *  Only meaningful with `interpolate`. */
  gridPresets?: DurationGridPreset[]
  /** Portal target — pass a themed container (e.g. a per-voice orbiter-theme scope) so the keypad's
   *  surface/numerals read that theme instead of the host document's. Omit for the document body. */
  container?: HTMLElement | null
  /** Apply the confirmed entry. The provider closes the keypad afterwards. */
  onSubmit: (detail: NumericSubmitDetail) => void
}

export interface NumericKeyboardApi {
  open: (request: NumericKeyboardRequest) => void
}

const NumericKeyboardContext = createContext<NumericKeyboardApi>({ open: () => {} })

export function useNumericKeyboard(): NumericKeyboardApi {
  return useContext(NumericKeyboardContext)
}

export function NumericKeyboardProvider({
  children,
  container,
}: {
  children: ReactNode
  /** Default portal target for every request that doesn't set its own `container` — pass the
   *  app's themed portal scope here so controls that open the keypad internally (e.g. the
   *  pre-wired value slider) land in it without each call site re-plumbing the scope. A
   *  request-level `container` still wins (e.g. a per-voice theme scope). */
  container?: HTMLElement | null
}) {
  const [request, setRequest] = useState<NumericKeyboardRequest | null>(null)
  // Bump per open so the keypad fully remounts (buffer + duration reset) even when
  // the same control re-opens with the same value.
  const openIdRef = useRef(0)
  const [openId, setOpenId] = useState(0)
  // Remember the last interpolation duration across opens (the keypad remounts per open,
  // but this ref outlives it) — set a ramp length on one control and it carries to the next.
  const lastDurationRef = useRef(0)

  const open = useCallback((req: NumericKeyboardRequest) => {
    openIdRef.current += 1
    setOpenId(openIdRef.current)
    setRequest(req)
  }, [])

  const close = useCallback(() => setRequest(null), [])

  const api = useMemo<NumericKeyboardApi>(() => ({ open }), [open])

  return (
    <NumericKeyboardContext.Provider value={api}>
      {children}
      <Dialog
        open={request != null}
        onOpenChange={(isOpen) => {
          if (!isOpen) close()
        }}
      >
        <DialogContent container={request?.container ?? container ?? undefined} className="ps-numkbd-dialog" data-ui-interactive>
          <DialogTitle className="ps-numkbd-sronly">{request?.title ?? 'Numeric keypad'}</DialogTitle>
          {request ? (
            <NumericKeyboard
              key={openId}
              title={request.title}
              value={request.value}
              min={request.min}
              max={request.max}
              step={request.step}
              defaultValue={request.defaultValue}
              interpolate={request.interpolate}
              initialDurationS={lastDurationRef.current}
              gridPresets={request.gridPresets}
              onDurationChange={(seconds) => {
                lastDurationRef.current = seconds
              }}
              onSubmit={(detail) => {
                request.onSubmit(detail)
                close()
              }}
              onCancel={close}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </NumericKeyboardContext.Provider>
  )
}
