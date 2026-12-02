import * as React from "react"
import type { FigureEvent, FigureScene, FigureTap, Mounted } from "../../anatomy/types"

// The runtime is a separate chunk, loaded when the first figure comes near: a page that never shows
// a figure never downloads it, and every figure shares one copy.
let runtime: Promise<typeof import("../../anatomy/runtime")> | null = null
const loadRuntime = () => {
  runtime ??= import("../../anatomy/runtime").catch((error) => {
    // A load that failed once is tried again by the next figure.
    runtime = null
    throw error
  })
  return runtime
}

const text = (url: string, init?: RequestInit) =>
  fetch(url, init).then((r) => (r.ok ? r.text() : Promise.reject(new Error(`${r.status} ${url}`))))

/** How long the moving drawing waits for the picture before it reads the file itself. */
const PICTURE_WAIT_MS = 2000

/**
 * Whether the picture is in the browser's cache now: true once it has loaded (or failed), false at
 * once when there is none, or when it has not come in time. The moving drawing is the same file:
 * read after the picture, it comes from the cache instead of a second download. The figure is near
 * by now, so a lazy picture that has not started is started.
 */
const pictureSettled = (img: HTMLImageElement | null) => {
  if (!img) return Promise.resolve(false)
  if (img.complete) return Promise.resolve(true)
  if (img.loading === "lazy") img.loading = "eager"
  return new Promise<boolean>((done) => {
    const settle = (cached: boolean) => {
      window.clearTimeout(timer)
      done(cached)
    }
    const timer = window.setTimeout(() => settle(false), PICTURE_WAIT_MS)
    img.addEventListener("load", () => settle(true), { once: true })
    img.addEventListener("error", () => settle(true), { once: true })
  })
}

/** Named points of the drawing, as fractions of its width and height. */
export type FigureAnchors = Record<string, [number, number]>

export interface AnatomyFigureProps {
  /** The folder the figure's files are served from, e.g. `/figures/landing`. */
  base: string
  /** The figure's file name: `<name>-<theme>.svg` and `<name>.json` in `base`. */
  name: string
  /** Another arrangement of the same figure, for a narrow column. */
  narrow?: string
  /** When the narrow arrangement applies. */
  narrowQuery?: string
  theme?: "dark" | "light"
  /** Where the drawing sits in its box when the box is taller than it. */
  align?: "center" | "bottom"
  /** Load the picture with the page. Otherwise it loads when it comes near. */
  eager?: boolean
  /** Let what the page lays on the drawing stand past the box's edges instead of being cut at them. */
  bleed?: boolean
  /** What the drawing shows, for screen readers. Without it the figure is decoration. */
  label?: string
  /** A tap on one of the figure's objects. */
  onTap?: (tap: FigureTap) => void
  /**
   * A part answering a mover. Delivered only while the figure is in the middle band of the screen
   * (`audibleBand`), so a figure out of sight never sounds.
   */
  onEvent?: (event: FigureEvent, which: string) => void
  /** The band of the screen a figure must be in for its events to reach `onEvent`. */
  audibleBand?: string
  /** A tap in the box but off the drawing, with where across the box (0 to 1). */
  onBackgroundTap?: (x: number) => void
  /** How many of the figure's visitors are there now. */
  onCount?: (n: number) => void
  /** The ring drawn where a tap lands, by what was tapped (default 30 viewBox px, 1400 ms). */
  pingOf?: (kind: string) => { r: number; ms: number } | undefined
  /** Hold the figure still. */
  paused?: boolean
  /** Sizes the box: the drawing fits inside it. */
  className?: string
  /** The page's own content over the drawing, placed at the figure's named points. */
  children?: (anchors: FigureAnchors, which: string) => React.ReactNode
}

/**
 * A built anatomy figure on a page. It shows the picture first; when the figure comes near the
 * screen, the same drawing goes on the stage and starts to move (the shared runtime). If that fails,
 * the picture stays. It makes no sound itself: taps and events go to the page. Under reduced motion it
 * moves slower, and off screen it does not run.
 */
export function AnatomyFigure({
  base,
  name,
  narrow,
  narrowQuery = "(max-width: 639.98px)",
  theme = "dark",
  align = "center",
  eager = false,
  bleed = false,
  label,
  onTap,
  onEvent,
  audibleBand = "-25% 0px -25% 0px",
  onBackgroundTap,
  onCount,
  pingOf,
  paused = false,
  className,
  children,
}: AnatomyFigureProps) {
  const boxRef = React.useRef<HTMLDivElement>(null)
  const stageRef = React.useRef<HTMLDivElement>(null)
  const imgRef = React.useRef<HTMLImageElement>(null)
  const mountedRef = React.useRef<Mounted | null>(null)
  const hooks = React.useRef({ onTap, onEvent, onCount, pingOf })
  hooks.current = { onTap, onEvent, onCount, pingOf }
  const pausedRef = React.useRef(paused)
  pausedRef.current = paused
  const [isNarrow, setIsNarrow] = React.useState<boolean | null>(null)
  const [near, setNear] = React.useState(false)
  const [scene, setScene] = React.useState<FigureScene | null>(null)
  const [ratio, setRatio] = React.useState<number | null>(null)

  React.useEffect(() => {
    const width = window.matchMedia(narrowQuery)
    const update = () => setIsNarrow(width.matches)
    update()
    width.addEventListener("change", update)
    return () => width.removeEventListener("change", update)
  }, [narrowQuery])

  React.useEffect(() => {
    const el = boxRef.current
    if (near || !el) return
    // A slide of a carousel is clipped until it is shown: watch the carousel instead.
    const target = el.closest('[data-slot="carousel"]') ?? el
    const io = new IntersectionObserver(([hit]) => hit.isIntersecting && setNear(true), {
      rootMargin: "100% 0px",
    })
    io.observe(target)
    return () => io.disconnect()
  }, [near])

  const which = narrow && isNarrow ? narrow : name
  // Known once the width has been read: a figure with one arrangement is not rebuilt when it changes.
  const ready = isNarrow !== null

  // A picture that loaded before the page woke up never tells: read its shape here.
  React.useEffect(() => {
    const img = imgRef.current
    if (img?.complete && img.naturalWidth && img.naturalHeight)
      setRatio(img.naturalWidth / img.naturalHeight)
  }, [])

  React.useEffect(() => {
    const stage = stageRef.current
    if (!near || !ready || !stage) return
    let gone = false
    // Whether the figure is in the band of the screen where its events reach the page. Watched from
    // the mount, so the first event already knows (an observer reports a moment after it starts).
    let audible = false
    let hearing: IntersectionObserver | null = null
    Promise.all([
      // The picture's own file: once the picture is in, taken from the cache as it just came,
      // without asking the server again. With no picture to wait for, read as usual.
      pictureSettled(imgRef.current).then((cached) =>
        gone
          ? Promise.reject(new Error("gone"))
          : text(`${base}/${which}-${theme}.svg`, cached ? { cache: "force-cache" } : undefined)
      ),
      text(`${base}/${which}.json`).then((json) => JSON.parse(json) as FigureScene),
      loadRuntime(),
    ])
      .then(([picture, data, { mount }]) => {
        if (gone) return
        stage.innerHTML = picture
        const svg = stage.querySelector("svg")
        if (!svg) return
        // The kit sizes a drawing by its width; here the box decides.
        svg.style.height = "100%"
        svg.setAttribute("preserveAspectRatio", "xMidYMid meet")
        svg.removeAttribute("role")
        svg.removeAttribute("aria-label")
        svg.setAttribute("aria-hidden", "true")
        if (hooks.current.onEvent && boxRef.current) {
          hearing = new IntersectionObserver(
            ([hit]) => {
              audible = hit.isIntersecting
            },
            { rootMargin: audibleBand }
          )
          hearing.observe(boxRef.current)
        }
        mountedRef.current = mount(stage, data, {
          tap: (tap) => hooks.current.onTap?.(tap),
          event: (event) => {
            if (audible) hooks.current.onEvent?.(event, which)
          },
          count: (n) => hooks.current.onCount?.(n),
          ping: (kind) => hooks.current.pingOf?.(kind),
        })
        if (pausedRef.current) mountedRef.current.pause(true)
        setRatio(data.width / data.height)
        setScene(data)
      })
      .catch((error) => {
        if (gone) return
        // The picture stays in place of the moving figure.
        console.warn("[anatomy] figure failed", which, error)
        stage.innerHTML = ""
      })
    return () => {
      gone = true
      hearing?.disconnect()
      mountedRef.current?.()
      mountedRef.current = null
      stage.innerHTML = ""
      setScene(null)
    }
  }, [near, ready, which, theme, base, audibleBand])

  React.useEffect(() => {
    mountedRef.current?.pause(paused)
  }, [paused])

  // The box's inner size: the drawing takes the largest shape of its own that fits in it.
  const [room, setRoom] = React.useState<{ w: number; h: number } | null>(null)
  React.useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      setRoom((was) => (was && was.w === w && was.h === h ? was : { w, h }))
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const live = scene !== null
  // The drawing's own shape inside the box, so the page's content can be placed on it.
  const fit = ratio && room ? Math.min(room.w, room.h * ratio) : null
  const frame: React.CSSProperties = fit
    ? { width: fit, height: fit / (ratio ?? 1) }
    : { width: "100%", height: "100%" }

  return (
    <div
      ref={boxRef}
      data-slot="anatomy-figure"
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      onClick={
        onBackgroundTap
          ? (e) => {
              if ((e.target as Element).closest("svg")) return
              const box = e.currentTarget.getBoundingClientRect()
              onBackgroundTap((e.clientX - box.left) / Math.max(1, box.width))
            }
          : undefined
      }
      className={`flex justify-center ${bleed ? "overflow-visible" : "overflow-hidden"} ${align === "bottom" ? "items-end" : "items-center"} ${className ?? ""}`}
    >
      <div className="relative shrink-0" style={frame}>
        {!live && (
          <picture>
            {narrow && <source media={narrowQuery} srcSet={`${base}/${narrow}-${theme}.svg`} />}
            <img
              ref={imgRef}
              src={`${base}/${name}-${theme}.svg`}
              alt=""
              loading={eager ? "eager" : "lazy"}
              decoding="async"
              className={`block size-full object-contain ${align === "bottom" ? "object-bottom" : ""}`}
              onLoad={(e) => {
                const img = e.currentTarget
                if (img.naturalWidth && img.naturalHeight)
                  setRatio(img.naturalWidth / img.naturalHeight)
              }}
            />
          </picture>
        )}
        <div ref={stageRef} className="size-full touch-manipulation" hidden={!live} />
        {live && scene.anchors && children?.(scene.anchors, which)}
      </div>
    </div>
  )
}
