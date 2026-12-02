import * as React from "react"
import { buildFaunaFigure, drawSegments, foregroundStroke } from "../../dna"
import { cn } from "../utils"

export type DnaFaunaProps = React.ComponentProps<"div"> & {
  /** 1..5 */
  diversity: number
  intelligence?: string
  relationship?: string
  /** m/s^2; defaults to ~9.81. */
  gravity?: number
  /**
   * Overrides the seed derived from the section's own values. Note that `worldId` takes
   * precedence over it, so passing both leaves this without effect.
   */
  seed?: number | string
  className?: string
  worldId?: string
  /** Accepted for API parity; the fauna figure does not read the elemental mix. */
  elementMix?: { air: number; water: number; fire: number; earth: number }
  /** Line width multiplier (default 1.5). */
  lineWidth?: number
  /** Stroke colour. Falls back to `--color-foreground` when omitted. */
  canvasColor?: string
}

/** The fauna DNA figure: a dragon curve folded by diversity and intelligence. */
export function DnaFauna({
  diversity,
  intelligence,
  relationship,
  gravity = 9.81,
  seed,
  className,
  worldId,
  elementMix,
  lineWidth = 1.5,
  canvasColor,
  ...props
}: DnaFaunaProps) {
  void elementMix
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  const output = React.useMemo(
    () => buildFaunaFigure({ diversity, intelligence, relationship, gravity, seed, worldId }),
    [diversity, intelligence, relationship, gravity, seed, worldId]
  )

  React.useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    drawSegments(c, output.segs, output.bounds, {
      color: canvasColor || foregroundStroke(c, "#64748b"),
      lineWidth,
    })
  }, [output, canvasColor, lineWidth])

  return (
    <div data-slot="dna-fauna" className={cn("w-full", className)} {...props}>
      <div className="relative w-full aspect-square overflow-hidden bg-background">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
    </div>
  )
}
