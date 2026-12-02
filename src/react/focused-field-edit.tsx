"use client"

/**
 * FocusedFieldEditProvider + useFocusedFieldEdit — a focused, full-attention editing surface for a
 * single text field on mobile (or anywhere a distraction-free edit is wanted).
 *
 * The problem it solves: on a small screen, turning a label into an inline `<input>` pops the native
 * keyboard and reflows/breaks the surrounding interface (a timeline gutter, an inspector row), and it
 * is easy to lose track of WHAT you were editing. Instead, a control opens this overlay imperatively —
 * `useFocusedFieldEdit().open({ label, value, onSubmit })` — and it renders ONE {@link Dialog}
 * (anchored high so the keyboard doesn't cover it) that clearly names the field, shows the value in a
 * roomy input, and offers explicit Confirm / Cancel. The edit happens off to the side of the layout
 * (a portal), so nothing underneath moves.
 *
 * Presentation glue only — no app runtime coupling. The themed portal container is passed IN on the
 * request (so the overlay reads the caller's theme scope). The default context is a no-op `open`, so a
 * control rendered OUTSIDE the provider simply gets no focused editor and can fall back to inline.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import { Dialog, DialogContent, DialogFooter, DialogTitle } from './dialog'
import { Button } from './button'
import { cn } from './utils'

// Shared field chrome (matches the design-lib Input's token-driven surface). A native input/textarea
// is used directly — not the <Input> component — so the body can hold a ref for focus + select-all.
const FIELD_CLASS = cn(
  'flex w-full rounded-md border border-input bg-background px-3 py-2 text-base shadow-sm',
  'placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-highlight',
)

export interface FocusedFieldEditRequest {
  /** What is being edited — e.g. "Track name". Shown as the overlay heading so the context is explicit. */
  label?: string
  /** Optional leading icon/adornment shown beside the label — e.g. the kind-icon of the track being
   *  renamed, so the focused overlay mirrors what the user tapped. */
  icon?: ReactNode
  /** The current value (seeds the field). */
  value: string
  /** Render a multi-line textarea instead of a single-line input. */
  multiline?: boolean
  /** Placeholder shown when the value is empty. */
  placeholder?: string
  /** Confirm button caption (default "Done"). */
  confirmLabel?: string
  /** Optional max length for the field. */
  maxLength?: number
  /** Portal target — pass a themed container so the overlay reads that scope's tokens. */
  container?: HTMLElement | null
  /** Apply the confirmed value (raw, as typed — the caller trims/validates as its field needs).
   *  The provider closes the overlay afterwards. */
  onSubmit: (value: string) => void
  /** Called when the edit is dismissed without confirming (overlay / Escape / Cancel). */
  onCancel?: () => void
}

export interface FocusedFieldEditApi {
  open: (request: FocusedFieldEditRequest) => void
}

// null when no provider is mounted — lets a control (e.g. a timeline's inline-rename field) detect
// absence and fall back to its own inline editing instead of a dead no-op tap.
const FocusedFieldEditContext = createContext<FocusedFieldEditApi | null>(null)

const NOOP_API: FocusedFieldEditApi = { open: () => {} }

export function useFocusedFieldEdit(): FocusedFieldEditApi {
  // Never throws outside a provider — returns a no-op so unwrapped controls simply do nothing.
  return useContext(FocusedFieldEditContext) ?? NOOP_API
}

/** True when a {@link FocusedFieldEditProvider} is mounted above — use to decide whether to route a
 *  field through the focused overlay or fall back to inline editing. */
export function useFocusedFieldEditAvailable(): boolean {
  return useContext(FocusedFieldEditContext) != null
}

export function FocusedFieldEditProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<FocusedFieldEditRequest | null>(null)
  // Mirror the live request in a ref so confirm/cancel fire the caller's callback exactly once,
  // OUTSIDE a state updater (a side effect inside setRequest would double-fire under StrictMode).
  const requestRef = useRef<FocusedFieldEditRequest | null>(null)
  // Bump per open so the body remounts (draft reset + autofocus) even when re-opened with the same value.
  const openIdRef = useRef(0)
  const [openId, setOpenId] = useState(0)

  const open = useCallback((req: FocusedFieldEditRequest) => {
    requestRef.current = req
    openIdRef.current += 1
    setOpenId(openIdRef.current)
    setRequest(req)
  }, [])

  // Dismiss WITHOUT applying (overlay tap / Escape / Cancel). Null the ref first so a second
  // dismiss (e.g. Escape then animation-close) can't re-fire onCancel.
  const cancel = useCallback(() => {
    const req = requestRef.current
    requestRef.current = null
    setRequest(null)
    req?.onCancel?.()
  }, [])

  // Confirm — apply the trimmed value, then close (no onCancel).
  const confirm = useCallback((value: string) => {
    const req = requestRef.current
    requestRef.current = null
    setRequest(null)
    req?.onSubmit(value)
  }, [])

  const api = useMemo<FocusedFieldEditApi>(() => ({ open }), [open])

  return (
    <FocusedFieldEditContext.Provider value={api}>
      {children}
      <Dialog
        open={request != null}
        onOpenChange={(isOpen) => {
          if (!isOpen) cancel()
        }}
      >
        <DialogContent
          container={request?.container ?? undefined}
          // Anchor high so the native mobile keyboard (bottom half) doesn't cover the field;
          // return to centred on ≥sm where there is no on-screen keyboard.
          className="top-[9%] translate-y-0 w-[min(94vw,26rem)] gap-3 sm:top-[50%] sm:-translate-y-1/2"
          data-ui-interactive
        >
          {request ? (
            <FocusedFieldEditBody key={openId} request={request} onConfirm={confirm} onCancel={cancel} />
          ) : (
            // Radix requires a title for a11y even between opens.
            <DialogTitle className="sr-only">Edit field</DialogTitle>
          )}
        </DialogContent>
      </Dialog>
    </FocusedFieldEditContext.Provider>
  )
}

function FocusedFieldEditBody({
  request,
  onConfirm,
  onCancel,
}: {
  request: FocusedFieldEditRequest
  onConfirm: (value: string) => void
  onCancel: () => void
}) {
  const { label, icon, value, multiline, placeholder, confirmLabel, maxLength } = request
  const [draft, setDraft] = useState(value)
  const inputRef = useRef<HTMLInputElement>(null)
  const areaRef = useRef<HTMLTextAreaElement>(null)

  // Autofocus + select-all on open so the user can immediately overtype or edit.
  useEffect(() => {
    const el = multiline ? areaRef.current : inputRef.current
    if (!el) return
    el.focus()
    el.select()
  }, [multiline])

  const submit = () => onConfirm(draft)

  return (
    <>
      <DialogTitle className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        {icon != null && <span className="flex shrink-0 items-center [&_svg]:size-4">{icon}</span>}
        {label ?? 'Edit'}
      </DialogTitle>

      {multiline ? (
        <textarea
          ref={areaRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          rows={4}
          // Cmd/Ctrl+Enter commits a multi-line edit (plain Enter inserts a newline).
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
              e.preventDefault()
              submit()
            }
          }}
          className={FIELD_CLASS}
        />
      ) : (
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          // Enter commits a single-line edit.
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              submit()
            }
          }}
          // A larger tap target reads better in the focused surface.
          className={cn(FIELD_CLASS, 'h-11')}
        />
      )}

      <DialogFooter className="gap-2 sm:gap-2">
        <Button type="button" variant="ghost" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="button" onClick={submit}>
          {confirmLabel ?? 'Done'}
        </Button>
      </DialogFooter>
    </>
  )
}
