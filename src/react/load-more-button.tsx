'use client';

import * as React from 'react';
import { ChevronsDown } from 'lucide-react';

import { cn } from './utils';
import { Button } from './button';

export interface LoadMoreButtonProps
  // `asChild` is excluded deliberately: this always renders two children (the
  // label and the chevron), so Button's Slottable path would hit
  // React.Children.only and throw. Omitting it also keeps the generated
  // component manifest from advertising a prop that crashes.
  extends Omit<React.ComponentProps<typeof Button>, 'variant' | 'children' | 'asChild'> {
  /** Text shown next to the chevrons, e.g. "Show 3 more". */
  label: React.ReactNode;
}

/**
 * The platform's one way to reveal more of a list that has been cut short —
 * full width, borderless, with a double chevron that nudges down on hover so it
 * reads as "there is more below" rather than as a form control.
 *
 * It was already the feed's load-more affordance; it lives here so every list
 * that folds uses the same element instead of each surface inventing its own
 * bordered button. Callers own the label, including its i18n and any
 * loading text.
 */
function LoadMoreButton({ label, className, ...props }: LoadMoreButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      className={cn(
        'group inline-flex w-full items-center justify-center gap-2 rounded-lg px-4',
        className
      )}
      data-slot="load-more-button"
      {...props}
    >
      <span>{label}</span>
      <ChevronsDown
        className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-y-0.5"
        aria-hidden="true"
      />
    </Button>
  );
}

export { LoadMoreButton };
