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
   */
  cornerColors?: CornerColors
  /**
   * Entity accent: when `cornerColors` is omitted, the frame defaults to that entity's hue
   * (var(--ps-entity-<entity>)), so a track card frames in the track accent, a world in the world
   * accent, etc. Explicit `cornerColors` still win.
   */
  entity?: FrameEntity
  /**
   * Bracket line thickness. Defaults to the themeable var(--frame-border-width, 2px) so the frame
   * follows the active theme's frameBorderWidth. A number is treated as px; a string is used as-is.
   */
  lineWidth?: number | string
  /** Corner cap width (horizontal run), defaults to 20px */
  cornerWidth?: number
  /** Corner cap height (vertical run), defaults to 16px */
  cornerHeight?: number
  /** Draw lines connecting top & bottom corners across (inside the card). */
  connectHorizontal?: boolean
  /** Draw lines connecting left & right corners vertically (inside the card). */
  connectVertical?: boolean
  /** If true, corners use small rounding; if false, corners are perfectly square. Default: true */
  rounded?: boolean
  /** Optional header content (title, controls, etc.) */
  header?: React.ReactNode
  /** Optional footer content (action buttons, etc.) */
  footer?: React.ReactNode
  /** Additional styles to apply to the card wrapper */
  style?: React.CSSProperties
}

const DEFAULT_COLOR = "var(--color-border)"
// Frames are borderless (only the corner brackets are drawn), so elevation must follow the bracket
// LINES, not the card's bounding box — a box-shadow would paint a phantom rectangle. We apply a
// `filter: drop-shadow(...)` to the overlay, which casts a shadow shaped like the visible brackets.
// `--frame-shadow` must be a filter value (e.g. `drop-shadow(0 2px 3px rgba(0,0,0,.4))`); default
// `none` keeps the flat brand until a theme opts in.
const FRAME_SHADOW_FILTER = "var(--frame-shadow, none)"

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

export default function FourCornerCard({
  children,
  className,
  contentClassName,
  cornerColors,
  entity,
  lineWidth,
  cornerWidth = 20,
  cornerHeight = 16,
  connectHorizontal = false,
  connectVertical = false,
  rounded = true,
  header,
  footer,
  style,
}: Props) {
  const fallbackColor = entityColor(entity) ?? DEFAULT_COLOR
  const [bl, tl, tr, br] = normalizeCornerColors(cornerColors, fallbackColor)
  // Themeable thickness: explicit prop wins, else the theme var with a 2px fallback.
  const weight: number | string = lineWidth ?? "var(--frame-border-width, 2px)"

  return (
    <div className={`relative ${className ?? ""}`} style={style}>
      {/* content */}
      <div className={`relative ${contentClassName ?? ""}`}>
        {header && <div className="w-full">{header}</div>}
        {header && children && <div className="mt-5">{children}</div>}
        {!header && children}
        {footer && <div className="mt-5 w-full flex items-center justify-end gap-1">{footer}</div>}
      </div>

      {/* frame overlay — drop-shadow here follows the bracket lines, never the full rectangle */}
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ filter: FRAME_SHADOW_FILTER }}>
        {/* optional connectors first (so corners render above) */}
        {connectHorizontal && (
          <>
            {/* top connector */}
            <span
              className="absolute top-0"
              style={{ left: cornerWidth, right: cornerWidth, borderColor: tl, borderStyle: "solid", borderTopWidth: weight }}
            />
            {/* bottom connector */}
            <span
              className="absolute bottom-0"
              style={{ left: cornerWidth, right: cornerWidth, borderColor: bl, borderStyle: "solid", borderBottomWidth: weight }}
            />
          </>
        )}
        {connectVertical && (
          <>
            {/* left connector */}
            <span
              className="absolute left-0"
              style={{ top: cornerHeight, bottom: cornerHeight, borderColor: tl, borderStyle: "solid", borderLeftWidth: weight }}
            />
            {/* right connector */}
            <span
              className="absolute right-0"
              style={{ top: cornerHeight, bottom: cornerHeight, borderColor: tr, borderStyle: "solid", borderRightWidth: weight }}
            />
          </>
        )}

        {/* corners */}
        <span
          className={`absolute top-0 left-0 ${rounded ? 'rounded-tl-sm' : ''}`}
          style={{ width: cornerWidth, height: cornerHeight, borderColor: tl, borderStyle: "solid", borderTopWidth: weight, borderLeftWidth: weight }}
        />
        <span
          className={`absolute top-0 right-0 ${rounded ? 'rounded-tr-sm' : ''}`}
          style={{ width: cornerWidth, height: cornerHeight, borderColor: tr, borderStyle: "solid", borderTopWidth: weight, borderRightWidth: weight }}
        />
        <span
          className={`absolute bottom-0 left-0 ${rounded ? 'rounded-bl-sm' : ''}`}
          style={{ width: cornerWidth, height: cornerHeight, borderColor: bl, borderStyle: "solid", borderBottomWidth: weight, borderLeftWidth: weight }}
        />
        <span
          className={`absolute bottom-0 right-0 ${rounded ? 'rounded-br-sm' : ''}`}
          style={{ width: cornerWidth, height: cornerHeight, borderColor: br, borderStyle: "solid", borderBottomWidth: weight, borderRightWidth: weight }}
        />
      </span>
    </div>
  )
}
