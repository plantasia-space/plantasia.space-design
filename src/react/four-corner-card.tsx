"use client"

import React from "react"

type CornerColors =
  | string
  | [string]
  | [string, string]
  | [string, string, string]
  | [string, string, string, string]

/** Entity types whose accent hue (var(--ps-entity-<entity>)) can color the frame. */
export type FrameEntity = "track" | "world" | "orbiter" | "collection" | "clip"

export const entityColor = (e?: FrameEntity): string | undefined =>
  e ? `var(--ps-entity-${e})` : undefined

type Props = {
  children: React.ReactNode
  className?: string
  contentClassName?: string
  /**
   * Corner colors in order: bottom-left, top-left, top-right, bottom-right.
   * Shorthands:
   *  - 1 value → all corners
   *  - 2 values → [bottom(all bottom corners), top(all top corners)]
   *  - 3 values → [bottom-left, top-left, top-right] and bottom-right repeats the first (circle wrap)
   * When omitted, the color falls back to the entity accent (if `entity` is set) or var(--color-border).
   * Whatever color lands here is muted before it is drawn — see the note on the corner strength token.
   */
  cornerColors?: CornerColors
  /**
   * Entity accent: when `cornerColors` is omitted, the frame defaults to that entity's hue
   * (var(--ps-entity-<entity>)), so a track card frames in the track accent, a world in the world
   * accent, etc. Explicit `cornerColors` still win.
   */
  entity?: FrameEntity
  /**
   * Bracket line thickness. Defaults to the themeable var(--corner-card-corner-weight, 1px).
   * A number is treated as px; a string is used as-is.
   */
  lineWidth?: number | string
  /** Corner cap width (horizontal run). Defaults to the themeable corner size. */
  cornerWidth?: number
  /** Corner cap height (vertical run). Defaults to the themeable corner size. */
  cornerHeight?: number
  /** Draw lines connecting top & bottom corners across (inside the card). */
  connectHorizontal?: boolean
  /** Draw lines connecting left & right corners vertically (inside the card). */
  connectVertical?: boolean
  /** If true, corners use small rounding; if false, corners are perfectly square. Default: true */
  rounded?: boolean
  /**
   * Declare that the corners are a SIGNAL rather than decoration: a focus or selection marker, a
   * drag-and-drop target, a validation state.
   *
   * Such corners are drawn at rest and at the colour you pass, undiluted. Both halves matter. A
   * signal has to be readable without a pointer — and a frame like this is often `pointer-events:
   * none` with nothing focusable inside, so it can never be hovered or focused and would otherwise
   * stay invisible for good. Diluting it is just as wrong: callers that already express intensity
   * themselves (a dimmed secondary selection, say) would be muted twice and the distinction they
   * encode would collapse.
   */
  alwaysShowCorners?: boolean
  /** Optional header content (title, controls, etc.) */
  header?: React.ReactNode
  /** Optional footer content (action buttons, etc.) */
  footer?: React.ReactNode
  /** Additional styles to apply to the card wrapper */
  style?: React.CSSProperties
}

const DEFAULT_COLOR = "var(--color-border)"

/* Geometry and weight live in tokens so a theme can retune every card at once; the literals here
 * are only the safety net for consumers that load the components without the token sheet. */
const CORNER_WEIGHT = "var(--corner-card-corner-weight, 1px)"
const CORNER_SIZE = "var(--corner-card-corner-size, 14px)"
/* Negative: the brackets sit just OUTSIDE the filled edge rather than tracing it. */
const CORNER_OFFSET = "var(--corner-card-corner-offset, -7px)"
const CORNER_RADIUS = "var(--corner-card-radius, 0px)"

/* The card's surface carries the weight, so the brackets stay quiet: whatever color a caller asks
 * for — an entity accent, a destructive red, the plain border token — is diluted to the theme's
 * corner strength before it is drawn. That is what keeps a corner a hint rather than a hard line,
 * and it lets the accent survive without the frame shouting. Callers keep full control of the hue;
 * the theme keeps control of how loud it is. */
export const muteCornerColor = (color: string) =>
  `color-mix(in oklch, ${color} var(--corner-card-corner-strength, 12%), transparent)`

type Corner = "tl" | "tr" | "bl" | "br"

/* Literal class names — Tailwind scans this source, so they must never be built by interpolation. */
const ROUND_CLASS: Record<Corner, string> = {
  tl: "rounded-tl-sm",
  tr: "rounded-tr-sm",
  bl: "rounded-bl-sm",
  br: "rounded-br-sm",
}

function normalizeCornerColors(
  c: CornerColors | undefined,
  fallback: string
): [string, string, string, string] {
  if (!c) return [fallback, fallback, fallback, fallback]
  if (typeof c === "string") return [c, c, c, c]
  const arr = c as string[]
  if (arr.length === 1) return [arr[0], arr[0], arr[0], arr[0]]
  if (arr.length === 2) {
    const [bottom, top] = arr
    return [bottom, top, top, bottom] // [bl, tl, tr, br]
  }
  if (arr.length === 3) {
    const [bl, tl, tr] = arr
    return [bl, tl, tr, bl] // wrap like a circle
  }
  return [arr[0], arr[1], arr[2], arr[3]]
}

/**
 * The brand card: transparent, sitting on whatever background it lands on, with four corner
 * brackets just outside its edge as its only mark. They stay hidden until you hover — muted, never
 * a hard line — and nothing moves on press, because it is a card, not a button.
 *
 * Corner colour and geometry are theme-driven (see the --corner-card-* tokens), so the card reads
 * correctly in light and dark without a caller choosing between them.
 */
export default function FourCornerCard({
  children,
  className,
  contentClassName,
  cornerColors,
  entity,
  lineWidth,
  cornerWidth,
  cornerHeight,
  connectHorizontal = false,
  connectVertical = false,
  rounded = true,
  alwaysShowCorners = false,
  header,
  footer,
  style,
}: Props) {
  const fallbackColor = entityColor(entity) ?? DEFAULT_COLOR
  // Decoration is diluted to the theme's corner strength; a signal is drawn as the caller asked.
  const tone = alwaysShowCorners ? (c: string) => c : muteCornerColor
  const [bl, tl, tr, br] = normalizeCornerColors(cornerColors, fallbackColor).map(tone)
  const weight: number | string = lineWidth ?? CORNER_WEIGHT
  const capW: number | string = cornerWidth ?? CORNER_SIZE
  const capH: number | string = cornerHeight ?? CORNER_SIZE
  const roundClass = (corner: Corner) => (rounded ? ROUND_CLASS[corner] : "")

  return (
    <div
      className={`ps-corner-card ${className ?? ""}`}
      data-corners={alwaysShowCorners ? "always" : undefined}
      style={style}
    >
      {/* content */}
      <div className={`relative ${contentClassName ?? ""}`}>
        {header && <div className="w-full">{header}</div>}
        {header && children && <div className="mt-5">{children}</div>}
        {!header && children}
        {footer && <div className="mt-5 w-full flex items-center justify-end gap-1">{footer}</div>}
      </div>

      {/* Corner overlay. The brackets carry no shadow: the card is transparent, so there is no
        * surface for one to fall on. */}
      <span aria-hidden className="pointer-events-none absolute inset-0" data-corner-frame>
        {/* optional connectors first (so corners render above) */}
        {connectHorizontal && (
          <>
            {/* top connector */}
            <span
              className="absolute top-0"
              style={{ left: capW, right: capW, borderColor: tl, borderStyle: "solid", borderTopWidth: weight }}
            />
            {/* bottom connector */}
            <span
              className="absolute bottom-0"
              style={{ left: capW, right: capW, borderColor: bl, borderStyle: "solid", borderBottomWidth: weight }}
            />
          </>
        )}
        {connectVertical && (
          <>
            {/* left connector */}
            <span
              className="absolute left-0"
              style={{ top: capH, bottom: capH, borderColor: tl, borderStyle: "solid", borderLeftWidth: weight }}
            />
            {/* right connector */}
            <span
              className="absolute right-0"
              style={{ top: capH, bottom: capH, borderColor: tr, borderStyle: "solid", borderRightWidth: weight }}
            />
          </>
        )}

        {/* corners — offset outward, curving to match the card's own radius */}
        <span
          className={`absolute ${roundClass("tl")}`}
          style={{ top: CORNER_OFFSET, left: CORNER_OFFSET, width: capW, height: capH, borderColor: tl, borderStyle: "solid", borderTopWidth: weight, borderLeftWidth: weight, borderTopLeftRadius: CORNER_RADIUS }}
        />
        <span
          className={`absolute ${roundClass("tr")}`}
          style={{ top: CORNER_OFFSET, right: CORNER_OFFSET, width: capW, height: capH, borderColor: tr, borderStyle: "solid", borderTopWidth: weight, borderRightWidth: weight, borderTopRightRadius: CORNER_RADIUS }}
        />
        <span
          className={`absolute ${roundClass("bl")}`}
          style={{ bottom: CORNER_OFFSET, left: CORNER_OFFSET, width: capW, height: capH, borderColor: bl, borderStyle: "solid", borderBottomWidth: weight, borderLeftWidth: weight, borderBottomLeftRadius: CORNER_RADIUS }}
        />
        <span
          className={`absolute ${roundClass("br")}`}
          style={{ bottom: CORNER_OFFSET, right: CORNER_OFFSET, width: capW, height: capH, borderColor: br, borderStyle: "solid", borderBottomWidth: weight, borderRightWidth: weight, borderBottomRightRadius: CORNER_RADIUS }}
        />
      </span>
    </div>
  )
}
