import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "./utils"
import { contentFitClass, fitChildren, type ContentFit } from "./content-fit"

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-xs font-medium w-fit max-w-full whitespace-nowrap shrink-0 [&>svg]:size-3 gap-1 [&>svg]:pointer-events-none focus-visible:border-highlight focus-visible:ring-highlight/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive transition-[color,box-shadow] overflow-hidden",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground [a&]:hover:bg-primary/90",
        secondary:
          "border-transparent bg-[var(--color-foreground)] text-[var(--color-background)] font-bold  [a&]:hover:opacity-90",
        destructive:
          "border-transparent bg-destructive text-white [a&]:hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 dark:bg-destructive/60",
        outline:
          "text-foreground [a&]:hover:bg-accent [a&]:hover:text-accent-foreground",
      },
      /**
       * Quiet, borderless state labels. Where `variant` sets the badge's weight, `tone` sets its
       * meaning: a row of them reads as one calm group while staying tellable apart. Use for entity
       * state (draft, audience, licence) — reserve the bordered/solid `variant`s for emphasis.
       * Applied after `variant`, so a tone overrides that variant's fill and border.
       *
       * The tint is spelled out with `color-mix` rather than an opacity modifier
       * (`bg-success/15`): the semantic colors reach Tailwind through `@theme inline` as bare
       * `var(--…)`, so the shorthand compiles to a SOLID fallback plus a `@supports color-mix` rule —
       * consumers that miss the at-rule get an opaque chip. Spelling the mix out avoids the fallback. Both colors read `var(--…)` directly rather than the
       * `text-warning`/`bg-success` token utilities, which only exist where the `@theme` mapping in
       * styles/theme.css is loaded — the package's own index.css does not import it.
       *
       * The `color:` prefix is load-bearing: without it `text-[var(--x)]` is ambiguous (color or
       * font-size?), tailwind-merge cannot drop the variant's own text color, and the variant wins.
       */
      tone: {
        neutral:
          "border-transparent bg-[color-mix(in_oklab,var(--muted-foreground)_18%,transparent)] text-[color:var(--muted-foreground)]",
        info: "border-transparent bg-[color-mix(in_oklab,var(--primary)_15%,transparent)] text-[color:var(--primary)]",
        positive:
          "border-transparent bg-[color-mix(in_oklab,var(--success)_18%,transparent)] text-[color:var(--success-on-soft)]",
        warning:
          "border-transparent bg-[color-mix(in_oklab,var(--warning)_18%,transparent)] text-[color:var(--warning-on-soft)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

function Badge({
  className,
  variant,
  tone,
  fit,
  asChild = false,
  children,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & {
    asChild?: boolean
    /** What the label does when it is wider than the room it has. Default `nowrap`; use
     *  `truncate` for names and other text of unknown length. See `ContentFit`. */
    fit?: ContentFit
  }) {
  const Comp = asChild ? Slot : "span"

  return (
    <Comp
      data-slot="badge"
      data-fit={fit}
      className={cn(badgeVariants({ variant, tone }), contentFitClass(fit), className)}
      {...props}
    >
      {asChild ? children : fitChildren(children, fit)}
    </Comp>
  )
}

export { Badge, badgeVariants }
