import * as React from "react"
import {
  buildWorldFigure,
  projectWorldFigure,
  drawSegments,
  borderStroke,
  type WorldPlanetMetrics,
} from "../../dna"
import { cn } from "../utils"

export type DnaWorldProps = React.ComponentProps<"div"> & {
  /** 0..6; the cell count is 2^stage. */
  cleavageStage?: number
  seed?: number | string
  className?: string
  worldId?: string
  /** Accepted for API parity; the world figure does not read the elemental mix. */
  elementMix?: { air: number; water: number; fire: number; earth: number }
  /** Line width multiplier (default 1.5). */
  lineWidth?: number
  /** Stroke colour. Falls back to `--color-border` when omitted. */
  canvasColor?: string
  /** Overrides the camera the figure's inputs imply. Changing it does not rebuild. */
  yaw?: number
  pitch?: number
  /** Planet metrics that modulate the figure's morphology and camera. */
  planetMetrics?: WorldPlanetMetrics
}

/**
 * The world's own DNA figure: cleavage cells on a sphere, wired by nearest
 * neighbours and drawn as great-circle arcs.
 *
 * The build and the projection are separate passes, so `yaw`/`pitch` can change
 * every frame without re-running the slerp and the warp. For an animation loop,
 * skip this component and drive `buildWorldFigure` / `projectWorldFigure` /
 * `drawSegments` from `plantasia.space-design/dna` directly.
 */
export function DnaWorld({
  cleavageStage = 6,
  seed,
  className,
  worldId,
  elementMix,
  lineWidth = 1.5,
  planetMetrics,
  canvasColor,
  yaw,
  pitch,
  ...props
}: DnaWorldProps) {
  void elementMix
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null)

  // Deep-compare the metrics that actually reach the figure, so a fresh object
  // with the same values does not rebuild.
  const metricsSig = React.useMemo(
    () =>
      JSON.stringify({
        f: planetMetrics?.frequency_cpd ?? planetMetrics?.frequencyCpd ?? null,
        g: planetMetrics?.gravity_ms2 ?? planetMetrics?.gravityMs2 ?? null,
      }),
    [planetMetrics]
  )

  // The expensive pass: once per world.
  const figure = React.useMemo(
    () => buildWorldFigure({ cleavageStage, seed, worldId, planetMetrics }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cleavageStage, seed, worldId, metricsSig]
  )

  // The cheap pass: re-runs when the camera moves, never rebuilds geometry.
  const output = React.useMemo(
    () => projectWorldFigure(figure, yaw, pitch),
    [figure, yaw, pitch]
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
    <div data-slot="dna-world" className={cn("w-full", className)} {...props}>
      <div className="relative w-full aspect-square overflow-hidden bg-background">
        <canvas ref={canvasRef} className="w-full h-full" />
      </div>
    </div>
  )
}
