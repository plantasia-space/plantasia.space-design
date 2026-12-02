import * as React from 'react';

import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip';

/** The load meter's steps, lightest first: what a reading says. */
export type LoadFlaskStep = 'light' | 'medium' | 'heavy' | 'tooHeavy';

export interface LoadFlaskProps extends Omit<React.ComponentPropsWithoutRef<'span'>, 'children'> {
  /** The load meter's reading: 100 is where "too heavy" begins. */
  total: number;
  step: LoadFlaskStep;
  /** Height in px; the flask is 20 × 26. */
  size?: number;
  /** Accessible name (the step's word). Translate at the call site. Without one the flask is decorative. */
  label?: string;
  /** A contextual hint on hover and focus: what the reading means. Translate at the call site. */
  hint?: React.ReactNode;
}

/**
 * The steps' colours: the Orbiter green, then yellow and orange. Never red: how heavy an Orbiter's
 * sound is depends on the device, and a "too heavy" one can play well on a strong one.
 */
const STEP_COLOR: Record<LoadFlaskStep, string> = {
  light: 'var(--ps-entity-orbiter, oklch(0.78 0.12 165))',
  medium: 'var(--ps-entity-orbiter, oklch(0.78 0.12 165))',
  heavy: 'oklch(0.86 0.13 95)',
  tooHeavy: 'oklch(0.76 0.15 60)',
};

/** The most the flask fills: never to the brim. */
const MOST_FILL = 0.8;
/** The reading at which it reaches its most: past "too heavy", so the level keeps telling heavy ones apart. */
const FILL_AT = 150;

/** How full the flask is for a reading, 0 … 0.8: a gentle rise, a light one only a little at the bottom. */
export const loadFlaskFill = (total: number): number => MOST_FILL * Math.max(0, Math.min(1, total / FILL_AT));

// A lab flask: the outline, and the same shape clips the liquid. Drawn in a 20 × 26 box.
const FLASK = 'M8 2 H12 V10 L18 22 Q19 24 17 24 H3 Q1 24 2 22 L8 10 Z';
const TOP = 2;
const BOTTOM = 24;

/**
 * How heavy an Orbiter's sound is: a lab flask filled to its load meter reading, in its step's colour.
 * The Studio's meter draws it, and so does every card of an Orbiter (or of audio, for the Orbiter it
 * opens in). Information, never a warning: no words beside it, no red.
 */
export function LoadFlask({ total, step, size = 16, label, hint, style, ...props }: LoadFlaskProps) {
  const clip = React.useId();
  const fill = loadFlaskFill(total);
  const y = BOTTOM - (BOTTOM - TOP) * fill;
  const flask = (
    <span
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label || hint ? undefined : true}
      title={hint ? undefined : label}
      tabIndex={hint ? 0 : undefined}
      data-slot="load-flask"
      style={{ display: 'inline-flex', alignItems: 'center', flex: 'none', ...style }}
      {...props}
    >
      <svg width={(size * 20) / 26} height={size} viewBox="0 0 20 26" aria-hidden style={{ display: 'block' }}>
        <defs><clipPath id={clip}><path d={FLASK} /></clipPath></defs>
        {fill > 0 && <rect x="0" y={y} width="20" height={BOTTOM - y + 1} fill={STEP_COLOR[step]} clipPath={`url(#${clip})`} opacity="0.92" />}
        <path d={FLASK} fill="none" stroke="currentColor" strokeOpacity="0.6" strokeWidth="1.5" strokeLinejoin="round" />
      </svg>
    </span>
  );
  if (!hint) return flask;
  // Its own provider: a card can sit anywhere, with or without one above it.
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>{flask}</TooltipTrigger>
        <TooltipContent style={{ maxWidth: 260 }}>{hint}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
