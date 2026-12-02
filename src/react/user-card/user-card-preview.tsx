"use client"

/**
 * UserCardPreview — one way to ask "who is that?", spelled correctly for the pointer you have.
 *
 * Where hovering works, the card floats beside the trigger after a short delay. Where it does not
 * (touch), hover would be dead, so an inline info button opens the same card in a dialog. Both
 * routes render the SAME node — a person must not look different on a phone than on a laptop.
 *
 * `card` may be a function so the consumer can defer fetching until the card is actually asked
 * for: a roster of four people should cost four requests only if all four are looked at.
 */

import * as React from "react"
import { Info } from "lucide-react"

import { Dialog, DialogContent, DialogTitle } from "../dialog"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../hover-card"
import { useCanHover } from "../use-can-hover"
import { cn } from "../utils"

export interface UserCardPreviewProps {
  /** The thing you hover or stand the info button next to — usually the person's name. */
  children: React.ReactNode
  /** The card. As a function it receives whether the preview is open, for lazy fetching. */
  card: React.ReactNode | ((open: boolean) => React.ReactNode)
  /** The person's name. Titles the dialog, and names the trigger when `triggerLabel` is absent. */
  label: string
  /**
   * Accessible name for the touch trigger. A button announced as just "Alice, button" does not
   * say what pressing it DOES — pass something like "Preview Alice", localised by the consumer
   * (the library holds no copy of its own).
   */
  triggerLabel?: string
  /** Render the inline info button on touch devices. */
  showTouchTrigger?: boolean
  /** Skip the preview entirely and render the trigger alone. */
  disabled?: boolean
  openDelay?: number
  closeDelay?: number
  /**
   * Class for the portalled surface (hover content and dialog alike). Apps that portal into their
   * own theme need this — without it a portalled card resolves its tokens against the host
   * document and can come out unreadable.
   */
  contentClassName?: string
  className?: string
}

const OPEN_DELAY_MS = 200
const CLOSE_DELAY_MS = 120
const CARD_WIDTH = 272

/** The card surface is drawn by UserCard itself, so the container adds nothing of its own. */
const BARE_SURFACE = "overflow-hidden rounded-none border-0 bg-transparent p-0 shadow-none"

export function UserCardPreview({
  children,
  card,
  label,
  triggerLabel,
  showTouchTrigger = true,
  disabled = false,
  openDelay = OPEN_DELAY_MS,
  closeDelay = CLOSE_DELAY_MS,
  contentClassName,
  className,
}: UserCardPreviewProps) {
  const canHover = useCanHover()
  const [open, setOpen] = React.useState(false)
  const [dialogOpen, setDialogOpen] = React.useState(false)

  const resolve = (isOpen: boolean) => (typeof card === "function" ? card(isOpen) : card)

  if (disabled) return <>{children}</>

  if (!canHover) {
    return (
      <span className={cn("inline-flex items-center gap-1", className)} data-slot="user-card-preview">
        {children}
        {showTouchTrigger ? (
          <button
            type="button"
            aria-label={triggerLabel ?? label}
            data-slot="user-card-preview-trigger"
            onClick={(event) => {
              // The trigger commonly sits inside a link or a row that has its own press
              // behaviour; asking about someone must not also navigate.
              event.preventDefault()
              event.stopPropagation()
              setDialogOpen(true)
            }}
            className="inline-flex h-5 w-5 items-center justify-center rounded-full text-muted-foreground hover:bg-accent hover:text-foreground"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}

        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
          <DialogContent
            aria-describedby={undefined}
            className={cn(
              BARE_SURFACE,
              "w-[272px] max-w-none gap-0 [&>button]:right-2 [&>button]:top-2 [&>button]:z-20 [&>button]:rounded-full [&>button]:bg-background/85 [&>button]:p-1 [&>button]:opacity-100 [&>button]:shadow-sm [&>button]:backdrop-blur-sm",
              contentClassName
            )}
            onClick={(event) => event.stopPropagation()}
          >
            <DialogTitle className="sr-only">{label}</DialogTitle>
            {resolve(dialogOpen)}
          </DialogContent>
        </Dialog>
      </span>
    )
  }

  return (
    // The marker sits on an OUTER element, not on the trigger's child: `asChild` merges the
    // primitive's own props onto whatever it is given, and its `data-slot` wins — a marker put
    // there silently disappears.
    <span className={cn("inline-flex", className)} data-slot="user-card-preview">
      <HoverCard open={open} onOpenChange={setOpen} openDelay={openDelay} closeDelay={closeDelay}>
        <HoverCardTrigger asChild>
          <span className="inline-flex min-w-0">{children}</span>
        </HoverCardTrigger>
        <HoverCardContent
          align="start"
          sideOffset={8}
          className={cn(BARE_SURFACE, contentClassName)}
          style={{ width: CARD_WIDTH, maxWidth: CARD_WIDTH }}
        >
          {resolve(open)}
        </HoverCardContent>
      </HoverCard>
    </span>
  )
}
