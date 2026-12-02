import * as React from "react"
import { buildFloraFigure, drawSegments, textStroke } from "../../dna"
import { cn } from "../utils"

export type DnaFloraProps = React.ComponentProps<"div"> & {
  /** 1..5 */
  abundance: number
  types?: string[]
  culturalValue?: string
  /**
   * Overrides the seed derived from the section's own values. Note that `worldId` takes
   * precedence over it, so passing both leaves this without effect.
   */
  seed?: number | string
  /** m/s^2; defaults to ~9.81. */
  gravity?: number
  className?: string
  worldId?: string
  /** Accepted for API parity; the flora figure does not read the elemental mix. */
  elementMix?: { air: number; water: number; fire: number; earth: number }
  /** Line width multiplier (default 1.5). */
  lineWidth?: number
  /** Stroke colour. Falls back to the computed `color` when omitted. */
  canvasColor?: string
}

/** The flora DNA figure: a branching L-system plant. */
export function DnaFlora({
  abundance,
  types = [],
  culturalValue,
  seed,
  gravity = 9.81,
  className,
  worldId,
  elementMix,
  lineWidth = 1.5,
  canvasColor,
  ...props
}: DnaFloraProps) {
  void elementMix
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  const typesSig = React.useMemo(() => JSON.stringify(types), [types])
  const output = React.useMemo(
    () => buildFloraFigure({ abundance, types, culturalValue, seed, gravity, worldId }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [abundance, typesSig, culturalValue, seed, gravity, worldId]
  )

  React.useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    drawSegments(c, output.segs, output.bounds, {
      color: canvasColor || textStroke(c, "#111827"),
      lineWidth,
    })
  }, [output, canvasColor, lineWidth])

  return (
    <div data-slot="dna-flora" className={cn("w-full", className)} {...props}>
      <div className="relative w-full aspect-square overflow-hidden bg-background text-foreground">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
    </div>
  )
}
