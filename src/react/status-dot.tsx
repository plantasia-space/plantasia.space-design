"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "./utils"

/**
 * StatusDot — a small coloured dot for an at-a-glance state, e.g. a studio header's save state:
 * `ok` saved, `warn` unsaved changes, `busy` saving (breathes, still under reduced motion),
 * `error` failed, `default` neutral. Decorative by default; pass `label` to give it an accessible
 * name (rendered as `role="status"` so the change is announced).
 */
const statusDotVariants = cva("inline-block size-2 shrink-0 rounded-full", {
  variants: {
    tone: {
      default: "bg-foreground/40",
      ok: "bg-success",
      warn: "bg-warning",
      busy: "bg-warning animate-pulse motion-reduce:animate-none",
      error: "bg-destructive",
    },
  },
  defaultVariants: { tone: "default" },
})

export type StatusDotTone = NonNullable<VariantProps<typeof statusDotVariants>["tone"]>

export interface StatusDotProps
  extends Omit<React.ComponentProps<"span">, "children">,
    VariantProps<typeof statusDotVariants> {
  /** Accessible description of the state; omit when the dot is purely decorative. */
  label?: string
}

export function StatusDot({ tone, label, className, ...props }: StatusDotProps) {
  const named = Boolean(label)
  return (
    <span
      data-slot="status-dot"
      data-tone={tone ?? "default"}
      role={named ? "status" : undefined}
      aria-label={named ? label : undefined}
      aria-hidden={named ? undefined : true}
      title={label}
      className={cn(statusDotVariants({ tone }), className)}
      {...props}
    />
  )
}

export { statusDotVariants }
