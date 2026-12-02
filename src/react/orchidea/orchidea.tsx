import * as React from 'react'

import { entityColor, type LoaderEntity } from '../../loaders'
import { cn } from '../utils'
import { ORCHIDEA_ORDER, ORCHIDEA_PARTS } from './orchidea-parts'

/**
 * What the orchid is doing. An assistant maps its states one to one:
 *  - `asleep`: closed a while; the same pose, dimmer, a very slow breath
 *  - `idle`: open, nothing running; breathes, the leaves sway
 *  - `listening`: the person is typing; a small opening toward them, nothing stretches
 *  - `thinking`: waiting for an answer; the heart beats, the lips turn around it
 *  - `acting`: a change is landing; the heart pops, the wings flutter
 *  - `asking`: waiting for the person's OK; leans to one side, waits, leans to the other
 *  - `done`: finished; one bloom, then it rests (the heart in the place's colour, with `place`)
 *  - `still`: the mark as an icon; nothing moves (a button whose status shows elsewhere)
 */
export type OrchideaMood = 'asleep' | 'idle' | 'listening' | 'thinking' | 'acting' | 'asking' | 'done' | 'still'

export interface OrchideaProps extends Omit<React.ComponentPropsWithoutRef<'svg'>, 'children'> {
  mood?: OrchideaMood
  /** Width and height in px (any CSS length works through `style`). */
  size?: number
  /** Accessible name. Without one the orchid is decorative. Translate at the call site. */
  label?: string
  /** The place it works on. The orchid stays in ink (it is the brand); when it is `done`, its heart
   *  blooms once in this entity's colour, then returns with the rest. */
  place?: LoaderEntity
}

/**
 * Orchidea, the Plantasia Space orchid, as a small character: the brand mark's eleven parts (wings, top petal,
 * lower petals, heart, lips, stem, leaves) moved on their own by CSS transforms. A flat SVG with no
 * script per frame, so it costs about what an icon costs and can stay on screen anywhere. It takes
 * the text colour; reduced motion holds it still.
 */
export function Orchidea({ mood = 'idle', size = 24, label, place, className, style, ...props }: OrchideaProps) {
  return (
    <svg
      data-slot="orchidea"
      data-mood={mood}
      viewBox="0 0 512 512"
      width={size}
      height={size}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      className={cn('ps-orchidea', className)}
      style={place ? ({ '--ps-orchidea-place': entityColor(place), ...style } as React.CSSProperties) : style}
      {...props}
    >
      <g className="ps-orchidea__all">
        {ORCHIDEA_ORDER.map((part) => (
          <g key={part} className={`ps-orchidea__${part}`}>
            <path d={ORCHIDEA_PARTS[part]} />
          </g>
        ))}
      </g>
    </svg>
  )
}
