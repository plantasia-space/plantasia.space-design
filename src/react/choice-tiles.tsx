import * as React from 'react';
import { Slot, Slottable } from '@radix-ui/react-slot';

import { cn } from './utils';

/**
 * A row of two or three equal ways in: "Find a public jam" and "Create a jam".
 * Each tile is one tappable destination — icon, label, optional one-line hint — so a surface can
 * offer its choices directly instead of one generic CTA plus a paragraph explaining them.
 *
 * Layout follows the ROW's width, not the viewport (it is a container): narrow, each tile stacks
 * icon over label, centred; from `@md` up the icon sits beside the text. So it stays balanced in a
 * phone feed and in a wide desktop column alike.
 *
 * Presentation only. Put it inside whatever frame the surface uses (e.g. `FourCornerCard`) and pass
 * each tile its destination with `asChild` over the app's link:
 *
 *   <ChoiceTiles aria-label="Playground">
 *     <ChoiceTile asChild icon={<Radius />} title="Find a public jam" hint="Join people now">
 *       <Link href="/playground" />
 *     </ChoiceTile>
 *     …
 *   </ChoiceTiles>
 */
export function ChoiceTiles({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="choice-tiles"
      role="group"
      className={cn('@container flex w-full min-w-0 items-stretch gap-2', className)}
      {...props}
    />
  );
}

export type ChoiceTileProps = Omit<React.ComponentProps<'button'>, 'title'> & {
  /** The tile's glyph. Drawn in the primary accent, 24px. */
  icon?: React.ReactNode;
  /** The choice, verb first: "Create a jam". */
  title: React.ReactNode;
  /** One short line under the title. Optional; keep it to a few words. */
  hint?: React.ReactNode;
  /** Render as the child element (a link) instead of a `<button>`. */
  asChild?: boolean;
  /**
   * Marks the tile as the current choice when the row works as tabs (a page whose mode is one of
   * these choices). Paints it in the primary accent and sets `aria-pressed` on a button.
   */
  selected?: boolean;
};

export function ChoiceTile({
  icon,
  title,
  hint,
  asChild = false,
  selected,
  className,
  children,
  ...props
}: ChoiceTileProps) {
  const Comp = asChild ? Slot : 'button';
  return (
    <Comp
      data-slot="choice-tile"
      className={cn(
        'flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-center',
        'text-foreground no-underline transition-colors outline-none hover:bg-foreground/5',
        'focus-visible:ring-[3px] focus-visible:ring-highlight/50',
        '@md:flex-row @md:gap-3 @md:px-4',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'data-[state=on]:bg-primary/10 data-[state=on]:text-primary data-[state=on]:hover:bg-primary/15',
        className
      )}
      data-state={selected === undefined ? undefined : selected ? 'on' : 'off'}
      {...(asChild ? {} : { type: 'button' as const, 'aria-pressed': selected })}
      {...props}
    >
      {icon ? (
        <span
          data-slot="choice-tile-icon"
          aria-hidden="true"
          className="flex shrink-0 text-primary [&_svg]:size-6"
        >
          {icon}
        </span>
      ) : null}
      <span className="flex min-w-0 flex-col @md:text-left">
        <span data-slot="choice-tile-title" className="text-sm font-medium leading-tight">
          {title}
        </span>
        {hint ? (
          <span data-slot="choice-tile-hint" className="text-xs text-muted-foreground">
            {hint}
          </span>
        ) : null}
      </span>
      {asChild ? <Slottable>{children}</Slottable> : children}
    </Comp>
  );
}
