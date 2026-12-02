import * as React from 'react'
import { animateCanvas, type AnimatedCanvas, type DrawFn } from '../loaders'

/**
 * Draw a figure into a canvas on the loaders' shared clock. `draw` is read when it changes;
 * `inkKey` is anything the canvas's colour depends on (an entity), so a change reads it again.
 * `redraw` paints a still figure again (reduced motion) after something its drawing reads changed.
 * `held` keeps the figure on its current frame, off the clock.
 */
export function useAnimatedCanvas(
  draw: DrawFn,
  size: number,
  inkKey?: unknown,
  held = false,
): { ref: React.RefObject<HTMLCanvasElement | null>; redraw: () => void } {
  const ref = React.useRef<HTMLCanvasElement | null>(null)
  const figure = React.useRef<AnimatedCanvas | null>(null)
  // What the figure was last given: mounting paints once, and a change does only its own work.
  const given = React.useRef({ draw, size, inkKey })

  React.useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const f = animateCanvas(canvas, given.current)
    figure.current = f
    return () => {
      f.destroy()
      figure.current = null
    }
  }, [])

  React.useEffect(() => {
    const f = figure.current
    const was = given.current
    given.current = { draw, size, inkKey }
    if (!f) return
    if (was.draw !== draw) f.setDraw(draw)
    if (was.size !== size) f.setSize(size)
    if (was.inkKey !== inkKey) f.refresh()
  }, [draw, size, inkKey])

  React.useEffect(() => figure.current?.hold(held), [held])

  const redraw = React.useCallback(() => figure.current?.redraw(), [])
  return { ref, redraw }
}
