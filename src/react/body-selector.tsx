'use client'

import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { Moon, Sun } from 'lucide-react'
import { Icon } from './icons/Icon'
import { cn } from './utils'

/** The bodies of a world's system: its star, its moons, the world itself. */
export type BodyKey = 'star' | 'moon' | 'world'

/** Top to bottom, as a selector draws them. */
export const BODY_ORDER: readonly BodyKey[] = Object.freeze(['star', 'moon', 'world'])

/** English names, for a host that has no strings of its own yet. */
export const BODY_DEFAULT_LABEL: Readonly<Record<BodyKey, string>> = Object.freeze({
  star: 'Star',
  moon: 'Moon',
  world: 'World',
})

export type BodyGlyphProps = { size?: number; className?: string }
const glyphStyle = (size?: number) => (size ? { width: size, height: size } : undefined)
// Sized inline, as the World's icon is: a host's own svg size (a menu item's) never makes them differ.
const WorldGlyph = ({ size, className }: BodyGlyphProps) => <Icon name="entangled-world" className={className} style={glyphStyle(size)} />
const MoonGlyph = ({ size, className }: BodyGlyphProps) => <Moon aria-hidden="true" size={size} className={className} style={glyphStyle(size)} />
const StarGlyph = ({ size, className }: BodyGlyphProps) => <Sun aria-hidden="true" size={size} className={className} style={glyphStyle(size)} />

/** Each body's glyph, the same wherever a body is named: the selector, a drawer's axes, a menu. */
export const BODY_GLYPH: Readonly<Record<BodyKey, React.ComponentType<BodyGlyphProps>>> = Object.freeze({
  world: WorldGlyph,
  moon: MoonGlyph,
  star: StarGlyph,
})

const bodySelectorVariants = cva('', {
  variants: {
    variant: {
      /** The selector's own cells: a square per body, the picked one in the success ink, underlined. */
      default: 'flex flex-col items-start gap-1.5',
      /** No look of its own: the host's classes draw the group and its cells (a rail that already
       *  draws its other buttons, so the bodies read as part of one grid). */
      plain: '',
    },
  },
  defaultVariants: { variant: 'default' },
})

const BODY_BUTTON_CLASS =
  'inline-flex size-11 items-center justify-center border-b-2 border-transparent text-primary transition-colors hover:text-primary/70 disabled:pointer-events-none disabled:opacity-50 data-[active]:border-success data-[active]:text-success [&>svg]:size-5 [&>span]:size-5 [&>svg]:stroke-[2.25]'

/**
 * What a host adds to one body's button: an id and data attributes (a MIDI-learn hook's). The
 * selector owns the click, the state and the names, so none of those can be passed here.
 */
export type BodyButtonProps = { id?: string } & { [key: `data-${string}`]: string | undefined }

export interface BodySelectorProps
  extends Omit<React.ComponentProps<'div'>, 'onChange'>,
    VariantProps<typeof bodySelectorVariants> {
  /** The bodies present, in the order drawn. Defaults to all three in `BODY_ORDER`. */
  bodies?: readonly BodyKey[]
  /** The picked body; none when null. */
  value: BodyKey | null
  onValueChange: (body: BodyKey) => void
  /** A body drawn but not pickable now (no star data yet). Every body is pickable by default. */
  isEnabled?: (body: BodyKey) => boolean
  /** Each body's name: its button's accessible name and tooltip. */
  labels?: Partial<Record<BodyKey, string>>
  /** A longer tooltip than the name, for a host's hint layer (`data-hint`). */
  hint?: (body: BodyKey) => string | undefined
  /** Extra props for one body's button (a MIDI-learn hook's). */
  buttonProps?: (body: BodyKey) => BodyButtonProps | undefined
  /** Classes on every button; with `variant="plain"` they are its whole look. */
  buttonClassName?: string
}

/**
 * Pick one body of a world's system — Star, Moon, World — one glyph button each, top to bottom.
 * Presentational and controlled: it knows nothing of a camera or an editor. A host wires the pick
 * (play moves its camera there; a Studio shows that body's cards) and says which bodies are present.
 */
export function BodySelector({
  bodies = BODY_ORDER,
  value,
  onValueChange,
  isEnabled,
  labels,
  hint,
  buttonProps,
  buttonClassName,
  variant,
  className,
  'aria-label': ariaLabel = 'Bodies',
  ...props
}: BodySelectorProps) {
  return (
    <div
      data-slot="body-selector"
      role="group"
      aria-label={ariaLabel}
      className={cn(bodySelectorVariants({ variant }), className)}
      {...props}
    >
      {bodies.map((body) => {
        const Glyph = BODY_GLYPH[body]
        const label = labels?.[body] ?? BODY_DEFAULT_LABEL[body]
        const active = body === value
        return (
          <button
            key={body}
            type="button"
            data-slot="body-selector-item"
            data-body={body}
            {...buttonProps?.(body)}
            className={cn(variant === 'plain' ? undefined : BODY_BUTTON_CLASS, buttonClassName)}
            data-active={active || undefined}
            aria-pressed={active}
            aria-label={label}
            title={label}
            data-hint={hint?.(body)}
            disabled={isEnabled ? !isEnabled(body) : false}
            onClick={() => onValueChange(body)}
          >
            <Glyph />
          </button>
        )
      })}
    </div>
  )
}

export { bodySelectorVariants }
