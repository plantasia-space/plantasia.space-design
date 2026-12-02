"use client"

import * as React from "react"

import { cn } from "./utils"
import { Label } from "./label"

/**
 * Field & PropRow — the two labelled-control layouts ported from the EW studio `field.js`.
 * They are the building block of every inspector row.
 *
 *  • `Field`    — label *above* the control, with an optional hint below (stacked form item).
 *  • `PropRow`  — label left, control hugs the right edge (flex inline property row).
 *  • `FieldRow` — label left in a FIXED column, control fills the rest. Unlike `PropRow` (flex,
 *    right-aligned), the fixed label column makes consecutive rows ALIGN into two clean columns down
 *    the whole inspector — the two-column layout EW + orbiters were each hand-rolling with inline
 *    styles. The grid is a class compiled into the library stylesheet, so consumers get the alignment
 *    without their own Tailwind build. Override the label-column width with the `--field-row-label` var.
 *
 * All are layout-only wrappers around the library `Label`; the consumer supplies the control
 * (the library `Input`, `Select`, `Slider`, `ColorControl`, …) as children. This mirrors the
 * vanilla `createField({ control })` / `createPropRow({ control })` contract — no bespoke text/
 * number inputs are reintroduced; compose `<Field><Input/></Field>` with the existing primitives.
 */

export interface FieldProps extends React.ComponentProps<"div"> {
  label?: React.ReactNode
  hint?: React.ReactNode
  /** Forwarded to the label so it links to the control's id. */
  htmlFor?: string
  /**
   * Restyle the caption without abandoning the field. Some surfaces set their labels in a smaller,
   * letter-spaced key — a whole page of them reads as a rail of captions rather than as a form —
   * and without this the only way to get there was to stop using `Field` and hand-roll the pair.
   */
  labelClassName?: string
}

export function Field({
  label,
  hint,
  htmlFor,
  className,
  labelClassName,
  children,
  ...props
}: FieldProps) {
  return (
    <div data-slot="field" className={cn("flex flex-col gap-1", className)} {...props}>
      {label != null && (
        <Label
          htmlFor={htmlFor}
          className={cn("text-sm font-medium text-muted-foreground", labelClassName)}
        >
          {label}
        </Label>
      )}
      {children}
      {hint != null && hint !== "" && (
        <p data-slot="field-hint" className="text-[10px] text-muted-foreground">
          {hint}
        </p>
      )}
    </div>
  )
}

export interface PropRowProps extends React.ComponentProps<"div"> {
  label?: React.ReactNode
  htmlFor?: string
}

export function PropRow({ label, htmlFor, className, children, ...props }: PropRowProps) {
  return (
    <div
      data-slot="prop-row"
      className={cn("flex min-w-0 items-center justify-between gap-3 py-1", className)}
      {...props}
    >
      {label != null && (
        <Label htmlFor={htmlFor} className="text-sm text-muted-foreground">
          {label}
        </Label>
      )}
      <div data-slot="prop-row-control" className="flex min-w-0 items-center justify-end">
        {children}
      </div>
    </div>
  )
}

export interface FieldRowProps extends React.ComponentProps<"div"> {
  label?: React.ReactNode
  htmlFor?: string
}

export function FieldRow({ label, htmlFor, className, children, ...props }: FieldRowProps) {
  return (
    <div
      data-slot="field-row"
      className={cn(
        // Fixed label column (default 8.5rem, overridable via `--field-row-label`) + a flexible control
        // column that can shrink below its content (`minmax(0,1fr)`) so wide controls don't overflow.
        // 8.5rem keeps the 14px (`text-sm`) labels on one line for the common inspector captions.
        "grid items-center gap-3 py-1.5 [grid-template-columns:var(--field-row-label,8.5rem)_minmax(0,1fr)]",
        className,
      )}
      {...props}
    >
      {label != null && (
        <Label htmlFor={htmlFor} className="text-sm text-muted-foreground">
          {label}
        </Label>
      )}
      <div data-slot="field-row-control" className="flex min-w-0 items-center">
        {children}
      </div>
    </div>
  )
}
