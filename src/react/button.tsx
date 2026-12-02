import * as React from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';

import { cn } from './utils';
import { contentFitClass, fitChildren, groupFitClass, type ContentFit, type GroupFit } from './content-fit';

const buttonVariants = cva(
  "relative overflow-visible inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all cursor-pointer disabled:cursor-not-allowed disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*='size-'])]:size-[var(--button-icon-size,1rem)] shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-highlight focus-visible:ring-highlight/50 focus-visible:ring-[3px] aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive",
  {
    variants: {
      variant: {
        // Hover model: filled variants darken with /90, outlined/ghost get a
        // subtle /10 wash. Outlined borders use the plain named utility
        // (border-success / border-destructive) which compiles to a real
        // border-color rule — NOT border-[var(--success)], which Tailwind v4
        // reads as an ambiguous width and emits as an empty rule, letting the
        // base `* { border-color: var(--border) }` win.
        default:
          'border border-transparent bg-primary text-primary-foreground shadow-xs hover:bg-primary/90 [--corner-color:var(--primary)]',
        // Outlined variants must set border-color explicitly because the base
        // styles apply `* { border-color: var(--border) }` — without an
        // override, every border paints as --border.
        destructive:
          'border border-destructive bg-transparent text-destructive shadow-xs hover:bg-destructive/10 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40',
        destructiveFilled:
          'bg-destructive text-destructive-foreground shadow-xs hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40 [--corner-color:var(--destructive)]',
        // --success-foreground is transparent in dark mode (token bug). Route
        // to --primary-foreground for guaranteed contrast across themes.
        success:
          'bg-success text-primary-foreground shadow-xs hover:bg-success/90 focus-visible:ring-success/20 dark:focus-visible:ring-success/40 [--corner-color:var(--success)]',
        successOutlined:
          'border border-success bg-transparent text-success shadow-xs hover:bg-success/10 focus-visible:ring-success/20 dark:focus-visible:ring-success/40',
        outline:
          'border border-[color:var(--color-border)] bg-background shadow-xs text-[color:var(--color-foreground)]',
        outlineAccent:
          'border border-[color:var(--color-border-2)] bg-background shadow-xs text-[color:var(--color-border-2)] hover:bg-border-2/10',
        secondary:
          'bg-secondary text-secondary-foreground shadow-xs hover:bg-secondary/90 [--corner-color:var(--primary)]',
        ghost:
          '[--corner-color:color-mix(in_oklch,var(--foreground)_30%,transparent)] ' +
          'aria-pressed:bg-[color:var(--color-foreground)] aria-pressed:text-[color:var(--color-background)] ' +
          'dark:aria-pressed:bg-[color:var(--color-foreground)] dark:aria-pressed:text-[color:var(--color-background)]',
        // A ghost on/off button (a panel toggle in a header): when pressed only the glyph takes the
        // accent, with no fill, so an "on" toggle never reads as a solid block beside its neighbours.
        ghostToggle:
          '[--corner-color:color-mix(in_oklch,var(--foreground)_30%,transparent)] ' +
          'aria-pressed:text-primary aria-pressed:hover:bg-[color:color-mix(in_oklch,var(--primary)_14%,transparent)]',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        default: 'h-9 px-4 py-2 has-[>svg]:px-3',
        sm: 'h-8 rounded-md gap-1.5 px-3 has-[>svg]:px-2.5',
        lg: 'h-10 rounded-md px-6 has-[>svg]:px-4',
        // An icon button's icon follows the header's size inside a HeaderShell (16px elsewhere).
        icon: 'size-9 [--button-icon-size:var(--header-icon-size,1rem)]',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

// Brand corner-bracket markers. Injected for non-link buttons; the slide-in
// hover animation and per-corner geometry live in styles/effects.css, keyed
// off [data-corner]. aria-hidden — purely decorative.
const CORNERS = ['tl', 'tr', 'bl', 'br'] as const;

function ButtonCorners() {
  return (
    <>
      {CORNERS.map((c) => (
        <span key={c} data-corner={c} aria-hidden="true" />
      ))}
    </>
  );
}

function Button({
  className,
  variant,
  size,
  fit,
  asChild = false,
  children,
  ...props
}: Omit<React.ComponentProps<'button'>, 'size'> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
    /** What the label does when it is wider than the room it has. Default `nowrap`; use
     *  `truncate` or `wrap` for labels of unknown length. See `ContentFit`. */
    fit?: ContentFit;
  }) {
  const Comp = asChild ? Slot : 'button';

  // Every variant except `link` gets the corner brackets. For asChild we use
  // Radix <Slottable> so the bracket spans render INSIDE the slotted child
  // (e.g. an <a>) instead of as siblings — Slot is single-child and would
  // otherwise throw React.Children.only.
  const withCorners = variant !== 'link';

  return (
    <Comp
      data-slot="button"
      data-variant={variant ?? 'default'}
      data-fit={fit}
      className={cn(buttonVariants({ variant, size }), contentFitClass(fit, size ?? 'default'), className)}
      {...props}
    >
      {asChild ? <Slottable>{children}</Slottable> : fitChildren(children, fit)}
      {withCorners ? <ButtonCorners /> : null}
    </Comp>
  );
}

// Segmented button group (the homepage feed-selector pattern, formalized).
// Inline-flex rail holding Button[default] (active) + Button[ghost]
// (inactive). Inside a group the corner brackets flip from outward to inset
// (see [data-slot="button-group"] in styles/effects.css) so they stay within
// the rail instead of punching through the group bounds.
function ButtonGroup({
  className,
  tone = 'filter',
  fit,
  ...props
}: React.ComponentProps<'div'> & {
  /**
   * `filter` (default) mutes the buttons not chosen: a choice among views of one thing. `nav` keeps
   * them at full colour and marks hover and keyboard focus with a soft fill: places to go.
   */
  tone?: 'filter' | 'nav';
  /** What the group does when its buttons don't fit: `nowrap` (default), `wrap` or `scroll`. See `GroupFit`. */
  fit?: GroupFit;
}) {
  return (
    <div
      role="group"
      data-slot="button-group"
      data-tone={tone}
      data-fit={fit}
      className={cn('inline-flex items-center rounded-md p-0.5', groupFitClass(fit), className)}
      {...props}
    />
  );
}

export { Button, ButtonGroup, buttonVariants };
