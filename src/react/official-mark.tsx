import { Leaf } from 'lucide-react';
import * as React from 'react';

import { cn } from './utils';

export interface OfficialMarkProps extends React.ComponentPropsWithoutRef<'span'> {
  /** Accessible name and tooltip. Translate at the call site. */
  label?: string;
  /**
   * `chip` (default) is the 24px green circle used on entity cards.
   * `inline` is a bare leaf for dense rows (combobox items, label lines),
   * where a chip would crowd the text.
   */
  variant?: 'chip' | 'inline';
}

/**
 * The official-release mark: a leaf, never a star. Stars mean bookmarks across
 * the platform, so "official" carries its own glyph — green rather than the
 * gold accent, reading as "official/organic" instead of "favourited".
 */
export function OfficialMark({
  className,
  label = 'Official',
  variant = 'chip',
  ...props
}: OfficialMarkProps) {
  if (variant === 'inline') {
    return (
      <span
        className={cn('inline-flex flex-shrink-0 text-success', className)}
        aria-label={label}
        role="img"
        {...props}
      >
        <Leaf className="h-3.5 w-3.5" aria-hidden="true" />
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full',
        'bg-success/10 text-success ring-1 ring-success/20',
        className
      )}
      aria-label={label}
      title={label}
      {...props}
    >
      <Leaf className="h-[13px] w-[13px]" aria-hidden="true" />
    </span>
  );
}
