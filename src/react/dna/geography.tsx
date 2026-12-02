import * as React from "react"
import { buildGeographyFigure, drawSegments, borderStrokeRaw } from "../../dna"
import { cn } from "../utils"

export type DnaGeographyProps = React.ComponentProps<"div"> & {
  terrestrial?: string[]
  freshwater?: string[]
  marine?: string[]
  /** m/s^2; defaults to ~9.81. */
  gravity?: number
  /**
   * Overrides the seed derived from the section's own values. Note that `worldId` takes
   * precedence over it, so passing both leaves this without effect.
   */
  seed?: number | string
  className?: string
  worldId?: string
  /** Accepted for API parity; the geography figure does not read the elemental mix. */
  elementMix?: { air: number; water: number; fire: number; earth: number }
  /** Line width multiplier (default 1.5). */
  lineWidth?: number
  /** Stroke colour. Falls back to `--color-border` when omitted. */
  canvasColor?: string
}

/** The geography DNA figure: a space-filling curve shaped by the world's biomes. */
export function DnaGeography({
  terrestrial = [],
  freshwater = [],
  marine = [],
  gravity = 9.81,
  seed,
  className,
  worldId,
  elementMix,
  lineWidth = 1.5,
  canvasColor,
  ...props
}: DnaGeographyProps) {
  void elementMix
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  const biomesSig = React.useMemo(
    () => JSON.stringify([terrestrial, freshwater, marine]),
    [terrestrial, freshwater, marine]
  )
  const output = React.useMemo(
    () => buildGeographyFigure({ terrestrial, freshwater, marine, gravity, seed, worldId }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [biomesSig, gravity, seed, worldId]
  )

  React.useEffect(() => {
    const c = canvasRef.current
    if (!c) return
    drawSegments(c, output.segs, output.bounds, {
      color: canvasColor || borderStrokeRaw(c, "#94a3b8"),
      lineWidth,
    })
  }, [output, canvasColor, lineWidth])

  return (
    <div data-slot="dna-geography" className={cn("w-full", className)} {...props}>
      <div className="relative w-full aspect-square overflow-hidden bg-background">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
    </div>
  )
}
