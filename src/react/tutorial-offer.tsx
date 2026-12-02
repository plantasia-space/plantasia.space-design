"use client"

/**
 * TutorialOffer — asks before a guided tutorial starts: the tutorials icon and a title, an optional
 * line, a "don't show this tutorial again" box and Not now / Start. A plain Dialog, not an alert: an
 * offer is not a warning, so it closes on Escape or a press outside like any dialog. The
 * app decides when to offer (it knows the person's tutorial progress) and what each answer saves;
 * this only asks.
 *
 * Closed any way but Start (Not now, Escape, a press outside) reports `onDecline(never)`, where
 * `never` is the box: true means the person never wants this tutorial offered again.
 */
import { GraduationCap } from "lucide-react"
import * as React from "react"

import { Button } from "./button"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./dialog"
import { Checkbox } from "./checkbox"

export type TutorialOfferLabels = {
  title: string
  /** Optional second line; the title alone is the default. */
  body?: string
  never: string
  later: string
  start: string
}

export type TutorialOfferProps = {
  open: boolean
  labels: TutorialOfferLabels
  /** Start pressed. The dialog closes. */
  onStart: () => void
  /** Closed without Start. `never`: the "don't show this tutorial again" box was ticked. */
  onDecline: (never: boolean) => void
}

function TutorialOffer({ open, labels, onStart, onDecline }: TutorialOfferProps) {
  const [never, setNever] = React.useState(false)
  const starting = React.useRef(false)
  const id = React.useId()
  // Each opening starts unticked and not starting.
  React.useEffect(() => {
    if (!open) return
    starting.current = false
    setNever(false)
  }, [open])
  const onOpenChange = (next: boolean) => {
    if (!next && !starting.current) onDecline(never)
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="outline-none"
        // Focus the dialog, not its first control: no ring on the box or a button until the keyboard moves.
        onOpenAutoFocus={(e) => {
          e.preventDefault()
          ;(e.currentTarget as HTMLElement | null)?.focus()
        }}
        {...(labels.body ? {} : { "aria-describedby": undefined })}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2">
            <GraduationCap aria-hidden className="size-5 shrink-0" />
            {labels.title}
          </DialogTitle>
          {labels.body ? <DialogDescription>{labels.body}</DialogDescription> : null}
        </DialogHeader>
        <div className="flex min-w-0 items-center gap-2">
          <Checkbox id={id} checked={never} onCheckedChange={(v) => setNever(v === true)} />
          <label htmlFor={id} className="min-w-0 text-sm">{labels.never}</label>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">{labels.later}</Button>
          </DialogClose>
          <DialogClose asChild>
            <Button
              variant="successOutlined"
              onClick={() => {
                starting.current = true
                onStart()
              }}
            >
              {labels.start}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { TutorialOffer }
