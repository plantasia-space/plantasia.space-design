/**
 * The shared frame loop for live meters. Every mounted meter is driven from ONE
 * `requestAnimationFrame` chain, so a stage full of meters costs one callback rather than one each.
 * The loop exists only while at least one meter is mounted. Internal: not part of any barrel.
 */
export type Ticker = (deltaSeconds: number) => void

const tickers = new Set<Ticker>()
let frame: number | null = null
let lastFrameMs = 0

function runFrame(now: number) {
  // Clamp the delta so a backgrounded tab returning after several seconds doesn't apply one
  // enormous release step, which would read as the meter snapping rather than falling.
  const delta = lastFrameMs ? Math.min(0.05, (now - lastFrameMs) / 1000) : 0.016
  lastFrameMs = now
  tickers.forEach((tick) => {
    // The loop is SHARED. A `source` that throws must cost its own meter, not every other meter on
    // the page — and must not break the chain, which would freeze all of them permanently.
    try {
      tick(delta)
    } catch {
      /* this meter is on its own */
    }
  })
  frame = tickers.size ? requestAnimationFrame(runFrame) : null
}

/** Runs `tick` once per frame until the returned function is called. */
export function addTicker(tick: Ticker): () => void {
  if (typeof requestAnimationFrame !== "function") return () => {}
  tickers.add(tick)
  if (frame === null) {
    lastFrameMs = 0
    frame = requestAnimationFrame(runFrame)
  }
  return () => {
    tickers.delete(tick)
    if (!tickers.size && frame !== null) {
      cancelAnimationFrame(frame)
      frame = null
    }
  }
}
