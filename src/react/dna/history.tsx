import * as React from "react"
import { buildHistoryFigure, drawSegments, borderStroke, type HistoryPattern } from "../../dna"
import { cn } from "../utils"

export type DnaHistoryProps = React.ComponentProps<"div"> & {
  age?: string
  foundingEvent?: string
  majorConflict?: string
  /** Forces the pattern instead of deriving it from `age`. */
  pattern?: HistoryPattern
  /** m/s^2; defaults to ~9.81. */
  gravity?: number
  /**
   * Overrides the seed derived from the section's own values. Note that `worldId` takes
   * precedence over it, so passing both leaves this without effect.
   */
  seed?: number | string
  className?: string
  worldId?: string
  /** Accepted for API parity; the history figure does not read the elemental mix. */
  elementMix?: { air: number; water: number; fire: number; earth: number }
  /** Line width multiplier (default 1.5). */
  lineWidth?: number
  /** Stroke colour. Falls back to `--color-border` when omitted. */
  canvasColor?: string
}

/** The history DNA figure: a Sierpinski gasket or its arrowhead curve. */
export function DnaHistory({
  age,
  foundingEvent,
  majorConflict,
  pattern,
  gravity = 9.81,
  seed,
  className,
  worldId,
  elementMix,
  lineWidth = 1.5,
  canvasColor,
  ...props
}: DnaHistoryProps) {
  void elementMix
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  const output = React.useMemo(
    () =>
      buildHistoryFigure({ age, foundingEvent, majorConflict, pattern, gravity, seed, worldId }),
    [age, foundingEvent, majorConflict, pattern, gravity, seed, worldId]
  )

  React.useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    drawSegments(c, output.segs, output.bounds, {
      color: canvasColor || borderStroke(c, "#64748b"),
      lineWidth,
    })
  }, [output, canvasColor, lineWidth])

  return (
    <div data-slot="dna-history" className={cn("w-full", className)} {...props}>
      <div className="relative w-full aspect-square overflow-hidden bg-background">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
    </div>
  )
}
