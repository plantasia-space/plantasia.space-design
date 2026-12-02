"use client"

import React from "react"
import { entityColor, muteCornerColor, type FrameEntity } from "./four-corner-card"

// Borderless bracket: elevation must follow the LINES, not the bounding box (a box-shadow would
// paint a phantom rectangle). We drop-shadow the overlay so the shadow is shaped like the bracket.
// `--frame-shadow` must be a filter value (e.g. `drop-shadow(0 2px 3px rgba(0,0,0,.4))`); default
// `none` keeps the flat brand until a theme opts in.
const FRAME_SHADOW_FILTER = "var(--frame-shadow, none)"

type Props = {
  children: React.ReactNode
  className?: string
  /**
   * Stroke color for the bracket. When omitted, falls back to the entity accent (if `entity` is set)
   * or var(--color-border).
   */
  color?: string
  /**
   * Entity accent: when `color` is omitted, the bracket defaults to that entity's hue
   * (var(--ps-entity-<entity>)). Explicit `color` still wins.
   */
  entity?: FrameEntity
  /** Which side to render the bracket on. Defaults to 'left' */
  side?: "left" | "right"
  /** Corner cap width (horizontal run), defaults to 10px */
  cornerWidth?: number
  /** Corner cap height (vertical run), defaults to 16px */
  cornerHeight?: number
  /** If true, the vertical stroke runs from top to bottom (no gap). Defaults to false */
  completeVertical?: boolean
  /**
   * Border thickness. Defaults to the themeable var(--frame-border-width, 2px) so the bracket
   * follows the active theme's frameBorderWidth. A number is treated as px; a string is used as-is.
   */
  lineWidth?: number | string
  /** If true, create a gap in the middle of the vertical stroke. Ignored when completeVertical is true. */
  showMiddleGap?: boolean
  /** Height in px of the middle gap when showMiddleGap is true (default 28) */
  middleGap?: number
  /** Offset in px to shift the middle gap up/down (positive moves down). Default 0 */
  middleOffset?: number
  /** Optional content to render at the vertical center near the bracket (e.g., a toggle button). */
  middleContent?: React.ReactNode
  /** Inner mode: draw a compact bracket centered vertically instead of spanning from edges. */
  inner?: boolean
  /** Height of the inner bracket in px (default 56). */
  innerHeight?: number
  /** Vertical offset of the inner bracket center in px (positive moves down). */
  innerOffset?: number
  /** Optional absolute anchors (px from top of container) for top/bottom cap centers when inner is true. */
  anchorTop?: number
  anchorBottom?: number
  /** If false, hide the horizontal corner caps and keep only the vertical stroke. */
  showCaps?: boolean
}

const TwoCornerCard = React.forwardRef<HTMLDivElement, Props>(function TwoCornerCard({
  children,
  className,
  color,
  entity,
  side = "left",
  cornerWidth = 10,
  cornerHeight = 16,
  completeVertical = false,
  lineWidth = "var(--frame-border-width, 2px)",
  showMiddleGap = false,
  middleGap = 28,
  middleOffset = 0,
  middleContent,
  inner = false,
  innerHeight = 56,
  innerOffset = 0,
  anchorTop,
  anchorBottom,
  showCaps = true,
}: Props, ref) {
  // Explicit color wins, else the entity accent (if given), else the neutral border token — then
  // diluted to the same corner strength the four-corner card uses, so the two brackets read as the
  // same quiet family in both themes rather than as a hard rule down the side.
  const strokeColor = muteCornerColor(color ?? entityColor(entity) ?? "var(--color-border)")
  const isLeft = side === "left"
  const verticalClass = isLeft ? "border-solid left-0" : "border-solid right-0"
  const topCapClass = isLeft
    ? "absolute border-solid rounded-tl-sm"
    : "absolute border-solid rounded-tr-sm"
  const bottomCapClass = isLeft
    ? "absolute border-solid rounded-bl-sm"
    : "absolute border-solid rounded-br-sm"

  const borderSideWidth = isLeft ? { borderLeftWidth: lineWidth } : { borderRightWidth: lineWidth }

  // Derived values for centered inner mode without anchors
  const innerTop = `calc(50% + ${innerOffset}px - ${innerHeight / 2}px)`
  const innerBottomTop = `calc(50% + ${innerOffset}px + ${innerHeight / 2}px - ${cornerHeight}px)`
  const verticalInnerTop = `calc(50% + ${innerOffset}px - ${innerHeight / 2}px + ${cornerHeight}px)`
  const verticalInnerHeight = `calc(${innerHeight}px - ${cornerHeight * 2}px)`

  const topSegmentHeight = `calc((${innerHeight}px - ${cornerHeight * 2}px - ${middleGap}px) / 2)`
  const bottomSegmentTop = `calc(50% + ${innerOffset}px + ${middleGap / 2}px)`

  // Anchored mode: explicit cap centers
  const useAnchors = inner && typeof anchorTop === 'number' && typeof anchorBottom === 'number'
  const capTopTopPx = useAnchors ? (anchorTop! - cornerHeight / 2) : undefined
  const capBottomTopPx = useAnchors ? (anchorBottom! - cornerHeight / 2) : undefined
  const verticalTopPx = useAnchors ? (anchorTop! + cornerHeight / 2) : undefined
  const verticalBottomPx = useAnchors ? (anchorBottom! - cornerHeight / 2) : undefined
  const midPx = useAnchors ? ((anchorTop! + anchorBottom!) / 2 + middleOffset) : undefined

  return (
    <div ref={ref} className={`relative ${className ?? ""}`}>
      {/* content */}
      <div className="relative">{children}</div>

      {/* optional centered middle content (e.g., a toggle) */}
      {middleContent && (
        <span
          className={`absolute z-10 ${isLeft ? "left-0 -translate-x-1/2" : "right-0 translate-x-[-50%]"} top-1/2 -translate-y-1/2 pointer-events-auto`}
          style={{ transform: `translate(${isLeft ? "-50%" : "-50%"}, calc(-50% + ${middleOffset}px))` }}
        >
          {middleContent}
        </span>
      )}

      {/* two-corner bracket overlay — drop-shadow here follows the bracket lines, not the rectangle */}
      <span aria-hidden className="pointer-events-none absolute inset-0" style={{ filter: FRAME_SHADOW_FILTER }}>
        {inner ? (
          <>
            {/* top/bottom caps (anchored or centered) */}
            {showCaps ? (
              <>
                <span
                  className={`${topCapClass} ${isLeft ? 'left-0' : 'right-0'}`}
                  style={{
                    top: useAnchors ? capTopTopPx : innerTop,
                    width: cornerWidth,
                    height: cornerHeight,
                    borderColor: strokeColor,
                    borderTopWidth: lineWidth,
                    ...borderSideWidth,
                  }}
                />
                <span
                  className={`${bottomCapClass} ${isLeft ? 'left-0' : 'right-0'}`}
                  style={{
                    top: useAnchors ? capBottomTopPx : innerBottomTop,
                    width: cornerWidth,
                    height: cornerHeight,
                    borderColor: strokeColor,
                    borderBottomWidth: lineWidth,
                    ...borderSideWidth,
                  }}
                />
              </>
            ) : null}

            {/* vertical stroke (supports gap) */}
            {showMiddleGap ? (
              useAnchors ? (
                <>
                  <span
                    className={`absolute ${verticalClass}`}
                    style={{
                      top: verticalTopPx,
                      bottom: `calc(100% - ${Math.max((midPx! - middleGap / 2), 0)}px)`,
                      borderColor: strokeColor,
                      ...borderSideWidth,
                    }}
                  />
                  <span
                    className={`absolute ${verticalClass}`}
                    style={{
                      top: `calc(${midPx! + middleGap / 2}px)`,
                      bottom: `calc(100% - ${verticalBottomPx}px)`,
                      borderColor: strokeColor,
                      ...borderSideWidth,
                    }}
                  />
                </>
              ) : (
                <>
                  <span
                    className={`absolute ${verticalClass}`}
                    style={{
                      top: verticalInnerTop,
                      height: topSegmentHeight,
                      borderColor: strokeColor,
                      ...borderSideWidth,
                    }}
                  />
                  <span
                    className={`absolute ${verticalClass}`}
                    style={{
                      top: bottomSegmentTop,
                      height: topSegmentHeight,
                      borderColor: strokeColor,
                      ...borderSideWidth,
                    }}
                  />
                </>
              )
            ) : (
              <span
                className={`absolute ${verticalClass}`}
                style={useAnchors ? {
                  top: verticalTopPx,
                  bottom: `calc(100% - ${verticalBottomPx}px)`,
                  borderColor: strokeColor,
                  ...borderSideWidth,
                } : {
                  top: verticalInnerTop,
                  height: verticalInnerHeight,
                  borderColor: strokeColor,
                  ...borderSideWidth,
                }}
              />
            )}
          </>
        ) : (
          // Original full-height bracket
          <>
            {showCaps ? (
              <>
                <span
                  className={`${topCapClass} ${isLeft ? 'left-0' : 'right-0'}`}
                  style={{
                    top: 0,
                    width: cornerWidth,
                    height: cornerHeight,
                    borderColor: strokeColor,
                    borderTopWidth: lineWidth,
                    ...borderSideWidth,
                  }}
                />
                <span
                  className={`${bottomCapClass} ${isLeft ? 'left-0' : 'right-0'}`}
                  style={{
                    bottom: 0,
                    width: cornerWidth,
                    height: cornerHeight,
                    borderColor: strokeColor,
                    borderBottomWidth: lineWidth,
                    ...borderSideWidth,
                  }}
                />
              </>
            ) : null}
            {completeVertical || !showMiddleGap ? (
              <span
                className={`absolute ${verticalClass}`}
                style={{
                  top: showCaps ? cornerHeight : 0,
                  bottom: showCaps ? cornerHeight : 0,
                  borderColor: strokeColor,
                  ...borderSideWidth,
                }}
              />
            ) : (
              <>
                <span
                  className={`absolute ${verticalClass}`}
                  style={{
                    top: cornerHeight,
                    bottom: `calc(50% + ${middleGap / 2 + middleOffset}px)`,
                    borderColor: strokeColor,
                    ...borderSideWidth,
                  }}
                />
                <span
                  className={`absolute ${verticalClass}`}
                  style={{
                    top: `calc(50% + ${middleGap / 2 + middleOffset}px)`,
                    bottom: cornerHeight,
                    borderColor: strokeColor,
                    ...borderSideWidth,
                  }}
                />
              </>
            )}
          </>
        )}
      </span>
    </div>
  )
})

export default TwoCornerCard
