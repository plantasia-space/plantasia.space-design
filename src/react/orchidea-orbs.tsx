import * as React from 'react'

import { budFigure, entityColor, STEP_ORBS, type LoaderEntity, type StepOrbKind } from '../loaders'
import { useAnimatedCanvas } from './use-animated-canvas'
import { cn } from './utils'

/** How long the bud takes to open before it holds still. */
const OPEN_MS = 1500

type OrbBaseProps = Omit<React.ComponentProps<'canvas'>, 'children'> & {
  /** Size in px. Default 20, the conversation's row size, which has its own small design. */
  size?: number
  /** The place Orchidea is working on, for its colour. Plain ink (`currentColor`) without one. */
  entity?: LoaderEntity
}

export type BudOrbProps = OrbBaseProps & {
  /** Opens the bud fully: how a finished request ends, in the place's colour. It eases open and stays. */
  open?: boolean
}

/**
 * Orchidea thinking: a closed bud on a stem that opens wider on each breath (four orchid
 * heartbeats), a small character changing at its heart on each beat. Decorative: the row says
 * what it means.
 */
export function BudOrb({ open = false, size = 20, entity, className, style, ...props }: BudOrbProps) {
  const [bud] = React.useState(() => budFigure(open ? 1 : 0))
  // Once open, the bud settles and holds still: a finished request costs nothing per frame.
  const [settled, setSettled] = React.useState(false)
  React.useEffect(() => {
    if (!open) {
      setSettled(false)
      return
    }
    const id = setTimeout(() => setSettled(true), OPEN_MS)
    return () => clearTimeout(id)
  }, [open])
  const { ref, redraw } = useAnimatedCanvas(bud.draw, size, entity, settled)
  React.useEffect(() => {
    bud.setOpen(open ? 1 : 0)
    redraw()
  }, [bud, open, redraw])
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-slot="bud-orb"
      data-open={open || undefined}
      className={cn('inline-block shrink-0', className)}
      style={{ width: size, height: size, color: entity ? entityColor(entity) : undefined, ...style }}
      {...props}
    />
  )
}

export type StepOrbProps = OrbBaseProps & {
  /**
   * What the step does: `scan` reads, `shape` changes something, `compose` makes something new
   * (see `stepOrbForCapability`), `constellation` loads conversations, `breath` waits for the
   * person's OK.
   */
  kind: StepOrbKind
}

/** A running step of Orchidea's, drawn in characters, one design per kind. Decorative: the row says what it means. */
export function StepOrb({ kind, size = 20, entity, className, style, ...props }: StepOrbProps) {
  const { ref } = useAnimatedCanvas(STEP_ORBS[kind], size, entity)
  return (
    <canvas
      ref={ref}
      aria-hidden="true"
      data-slot="step-orb"
      data-kind={kind}
      className={cn('inline-block shrink-0', className)}
      style={{ width: size, height: size, color: entity ? entityColor(entity) : undefined, ...style }}
      {...props}
    />
  )
}
