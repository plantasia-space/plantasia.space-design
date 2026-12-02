// A whole loader for pages that draw before React: the plant, and the Terminal words under it.

import { animateCanvas } from './clock'
import { pickPlant, PLANTS, type LoaderKind, type PlantName } from './plants'
import { mountTerminalText, type TerminalText } from './terminal'

/** The entities a loader can take its colour from. */
export type LoaderEntity = 'orbiter' | 'world' | 'collection' | 'track' | 'clip'

// The tokens' dark values, for pages that draw a loader before the lib's stylesheet is in
// (a plain-JS boot screen).
const ENTITY_FALLBACK: Record<LoaderEntity, string> = {
  track: 'oklch(0.78 0.12 350)',
  world: 'oklch(0.78 0.1 230)',
  orbiter: 'oklch(0.78 0.12 165)',
  collection: 'oklch(0.78 0.12 300)',
  clip: 'oklch(0.78 0.1 70)',
}

/** The CSS colour of an entity: its design token, with the token's value when the tokens aren't loaded. */
export const entityColor = (entity: LoaderEntity): string => `var(--ps-entity-${entity}, ${ENTITY_FALLBACK[entity]})`

export interface PlantLoaderOptions {
  /** What it waits for, when the page knows; otherwise a random plant, picked once. */
  kind?: LoaderKind
  /** Size in px. */
  size?: number
  /** The entity of what is loading; plain ink (the host's `color`) without one. */
  entity?: LoaderEntity
  /** The words under the loader, typed in Terminal style. */
  label?: string
}

export interface MountedPlantLoader {
  /** The plant this appearance shows. */
  readonly plant: PlantName
  /** The root element appended to the host. */
  readonly element: HTMLElement
  /** Type the next line (a new step of the load); `instant` for a live counter (see TerminalText). */
  setLabel(line: string, opts?: { instant?: boolean }): void
  destroy(): void
}

/**
 * Mount a plant loader in `host`: a centred column with the plant and, below it, the Terminal
 * words in the title font. A `role="status"` region, so the words are announced.
 */
export function mountPlantLoader(host: HTMLElement, options: PlantLoaderOptions = {}): MountedPlantLoader {
  const { kind, size = 48, entity, label = '' } = options
  const doc = host.ownerDocument
  const root = doc.createElement('div')
  root.setAttribute('role', 'status')
  root.dataset.slot = 'plant-loader'
  Object.assign(root.style, {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    gap: `${Math.round(Math.max(8, size / 6))}px`,
  })
  const canvas = doc.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.display = 'block'
  if (entity) canvas.style.color = entityColor(entity)
  root.append(canvas)
  host.append(root)

  const plant = pickPlant(kind)
  const figure = animateCanvas(canvas, { draw: PLANTS[plant], size })

  // The words come with the first line. Without one the loader is only the plant, and the
  // region is named "Loading" for screen readers.
  let terminal: TerminalText | null = null
  const setLabel = (line: string, opts?: { instant?: boolean }): void => {
    if (!terminal) {
      const words = doc.createElement('div')
      Object.assign(words.style, {
        fontFamily: 'var(--font-title)',
        letterSpacing: '0.03em',
        minHeight: '1.4em',
        lineHeight: '1.4',
      })
      root.append(words)
      root.removeAttribute('aria-label')
      terminal = mountTerminalText(words)
    }
    terminal.set(line, opts)
  }
  if (label) setLabel(label)
  else root.setAttribute('aria-label', 'Loading')

  return {
    plant,
    element: root,
    setLabel,
    destroy() {
      figure.destroy()
      terminal?.destroy()
      root.remove()
    },
  }
}

/**
 * The full-page loader overlay's box: fixed over the whole visible screen, the loader centred in
 * it, clear of notches and home bars. `100dvh` is the screen as it is now (a phone's browser bars
 * shown or not); `100vh` is the tallest it can be, which on a phone puts the centre below the
 * middle of what you see. Where `dvh` is unknown the height is dropped and `bottom: 0`
 * takes over. One style for the vanilla mount and the React overlay, so every app centres alike.
 */
export const LOADER_OVERLAY_STYLE = {
  position: 'fixed',
  top: '0',
  right: '0',
  bottom: '0',
  left: '0',
  height: '100dvh',
  boxSizing: 'border-box',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  overflow: 'hidden',
  paddingTop: 'max(1rem, env(safe-area-inset-top))',
  paddingRight: 'max(1rem, env(safe-area-inset-right))',
  paddingBottom: 'max(1rem, env(safe-area-inset-bottom))',
  paddingLeft: 'max(1rem, env(safe-area-inset-left))',
} as const

export interface PlantLoaderOverlayOptions extends PlantLoaderOptions {
  /** The overlay's background (a scrim over the page). Default `var(--background)`. */
  scrim?: string
  /** The ink of the words (and of the plant without an entity). Default `var(--foreground)`. */
  color?: string
  /** Stacking order. Default 50. */
  zIndex?: number
}

export interface MountedPlantLoaderOverlay extends MountedPlantLoader {
  /** The fixed overlay appended to the host; `element` is the loader inside it. */
  readonly overlay: HTMLElement
}

/**
 * Mount a full-page loader: the plant loader centred in a fixed overlay over the visible screen
 * (see `LOADER_OVERLAY_STYLE`). For a loader scoped to a card or a cell, use `mountPlantLoader`.
 * `destroy()` removes the overlay too.
 */
export function mountPlantLoaderOverlay(host: HTMLElement, options: PlantLoaderOverlayOptions = {}): MountedPlantLoaderOverlay {
  const { scrim = 'var(--background)', color = 'var(--foreground)', zIndex = 50, size = 96, ...loaderOptions } = options
  const overlay = host.ownerDocument.createElement('div')
  overlay.dataset.slot = 'plant-loader-overlay'
  Object.assign(overlay.style, LOADER_OVERLAY_STYLE, { background: scrim, color, zIndex: String(zIndex) })
  host.append(overlay)
  const loader = mountPlantLoader(overlay, { ...loaderOptions, size })
  loader.element.style.maxWidth = '100%'
  return {
    plant: loader.plant,
    element: loader.element,
    overlay,
    setLabel: loader.setLabel,
    destroy() {
      loader.destroy()
      overlay.remove()
    },
  }
}
