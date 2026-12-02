import * as React from 'react'

import { entityColor, LOADER_OVERLAY_STYLE, mountTerminalText, pickPlant, PLANTS, type LoaderEntity, type LoaderKind, type TerminalText } from '../loaders'
import { useAnimatedCanvas } from './use-animated-canvas'
import { cn } from './utils'

export type TerminalLabelProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /** The line to show. A new line deletes back to what it shares with the last one, then types the rest. */
  text: string
}

/**
 * The loader's words, as an old-machine terminal: typed in, with a block cursor that keeps
 * blinking while it waits. In the title font. Screen readers get the whole line.
 */
export function TerminalLabel({ text, className, ...props }: TerminalLabelProps) {
  const ref = React.useRef<HTMLDivElement | null>(null)
  const terminal = React.useRef<TerminalText | null>(null)
  const latest = React.useRef(text)
  latest.current = text

  React.useEffect(() => {
    const host = ref.current
    if (!host) return
    const t = mountTerminalText(host, latest.current)
    terminal.current = t
    return () => {
      t.destroy()
      terminal.current = null
    }
  }, [])
  React.useEffect(() => terminal.current?.set(text), [text])

  return (
    <div
      ref={ref}
      data-slot="terminal-label"
      className={cn('font-title min-h-[1.4em] leading-[1.4] tracking-[0.03em]', className)}
      {...props}
    />
  )
}

export type PlantLoaderProps = Omit<React.ComponentProps<'div'>, 'children'> & {
  /**
   * What it waits for, when the page knows: `connecting` (Seedhead), `creating` (Sprout),
   * `waiting` on someone else (Tendril), `orchidea` opening (Bloom). Without one, a random plant,
   * picked once when the loader appears and never the same as the last one.
   */
  kind?: LoaderKind
  /** Size in px (16, 24, 48, 96 are the designed ones). Default 48. */
  size?: number
  /** The entity of what is loading, for its colour. Plain ink (`currentColor`) without one. */
  entity?: LoaderEntity
  /** The words under the loader, typed in Terminal style. Translate at the call site. */
  label?: string
  /** A quieter line under the words, shown as it is (what is happening, in a sentence). */
  detail?: React.ReactNode
}

/**
 * A plant loader (Seedhead, Sprout, Tendril, Bloom, Mycelium, Wreath, Dandelion, Leaf or Reeds):
 * a few thin strokes on one 5.6 s loop, in the colour of what is loading, with the Terminal words
 * under it. A `role="status"` region.
 */
export function PlantLoader({ kind, size = 48, entity, label, detail, className, style, ...props }: PlantLoaderProps) {
  // Picked once per appearance (per mount), on the client: never during a server render.
  const [plant, setPlant] = React.useState<keyof typeof PLANTS | null>(kind ? pickPlant(kind) : null)
  React.useEffect(() => {
    setPlant(pickPlant(kind))
  }, [kind])
  const { ref } = useAnimatedCanvas(PLANTS[plant ?? 'seedhead'], size, entity)

  return (
    <div
      data-slot="plant-loader"
      role="status"
      aria-label={label ? undefined : (props['aria-label'] ?? 'Loading')}
      className={cn('inline-flex flex-col items-center', className)}
      style={{ gap: Math.round(Math.max(8, size / 6)), ...style }}
      {...props}
    >
      <canvas
        ref={ref}
        aria-hidden="true"
        data-slot="plant-loader-figure"
        className={cn('block', plant ? null : 'invisible')}
        style={{ width: size, height: size, color: entity ? entityColor(entity) : undefined }}
      />
      {label ? <TerminalLabel text={label} /> : null}
      {detail ? (
        <div data-slot="plant-loader-detail" className="text-center text-sm text-muted-foreground">
          {detail}
        </div>
      ) : null}
    </div>
  )
}

export type PlantLoaderOverlayProps = Omit<React.ComponentProps<'div'>, 'children'> &
  Pick<PlantLoaderProps, 'kind' | 'size' | 'entity' | 'label' | 'detail'> & {
    /** Classes for the loader inside the overlay (the overlay itself takes `className`). */
    loaderClassName?: string
  }

/**
 * A full-page loader: the `PlantLoader` centred in a fixed overlay over the visible screen
 * (`100dvh`, clear of notches and home bars), on the page background. Use it whenever a loader
 * stands in for the whole page, instead of an app wrapper with `h-screen` / `100vh`, which sits
 * below the middle on phones. Size 96 by default.
 */
export function PlantLoaderOverlay({
  kind,
  size = 96,
  entity,
  label,
  detail,
  loaderClassName,
  className,
  style,
  'aria-label': ariaLabel,
  ...props
}: PlantLoaderOverlayProps) {
  return (
    <div
      data-slot="plant-loader-overlay"
      className={cn('z-50 bg-background text-foreground', className)}
      style={{ ...LOADER_OVERLAY_STYLE, ...style }}
      {...props}
    >
      <PlantLoader
        kind={kind}
        size={size}
        entity={entity}
        label={label}
        detail={detail}
        aria-label={ariaLabel}
        className={cn('max-w-full', loaderClassName)}
      />
    </div>
  )
}
