import * as React from "react"
import { buildSocietyFigure, drawSegments, borderStroke } from "../../dna"
import { cn } from "../utils"

export type DnaSocietyProps = React.ComponentProps<"div"> & {
  civilization?: string
  beliefs?: string
  techLevel?: string
  energy?: string
  /** m/s^2; defaults to ~9.81. */
  gravity?: number
  /**
   * Overrides the seed derived from the section's own values. Note that `worldId` takes
   * precedence over it, so passing both leaves this without effect.
   */
  seed?: number | string
  className?: string
  worldId?: string
  /** Accepted for API parity; the society figure does not read the elemental mix. */
  elementMix?: { air: number; water: number; fire: number; earth: number }
  /** Line width multiplier (default 1.5). */
  lineWidth?: number
  /** Stroke colour. Falls back to `--color-border` when omitted. */
  canvasColor?: string
}

/** The society DNA figure: a lattice whose rule set comes from the world's energy. */
export function DnaSociety({
  civilization,
  beliefs,
  techLevel,
  energy,
  gravity = 9.81,
  seed,
  className,
  worldId,
  elementMix,
  lineWidth = 1.5,
  canvasColor,
  ...props
}: DnaSocietyProps) {
  void elementMix
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  const output = React.useMemo(
    () =>
      buildSocietyFigure({ civilization, beliefs, techLevel, energy, gravity, seed, worldId }),
    [civilization, beliefs, techLevel, energy, gravity, seed, worldId]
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
    <div data-slot="dna-society" className={cn("w-full", className)} {...props}>
      <div className="relative w-full aspect-square overflow-hidden bg-background">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
    </div>
  )
}
