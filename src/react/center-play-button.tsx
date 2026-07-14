"use client"

import * as React from "react"
import { Play, Pause } from "lucide-react"

import { cn } from "./utils"

/**
 * CenterPlayButton — the large play/pause button centered over the media in a playback overlay
 * (the classic big "play" affordance), distinct from the small transport button in the PlaybackBar
 * pill. Glass-on-media styling so it reads in both themes. Controlled by `playing`.
 *
 * Compose it with PlaybackBar over a positioned media container:
 *   <div className="relative">
 *     <video … />
 *     <div className="absolute inset-0 grid place-items-center">
 *       <CenterPlayButton playing={playing} onClick={togglePlay} />
 *     </div>
 *     <PlaybackBar … className="absolute bottom-3 left-1/2 -translate-x-1/2" />
 *   </div>
 */
export interface CenterPlayButtonProps
  extends Omit<React.ComponentProps<"button">, "onClick"> {
  playing: boolean
  onClick?: React.MouseEventHandler<HTMLButtonElement>
  /** Diameter in px. Default 72. */
  size?: number
}

export function CenterPlayButton({
  playing,
  onClick,
  size = 72,
  className,
  ...props
}: CenterPlayButtonProps) {
  return (
    <button
      type="button"
      data-slot="center-play-button"
      aria-label={playing ? "Pause" : "Play"}
      onClick={onClick}
      style={{ width: size, height: size }}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full text-white outline-none transition",
        "bg-[rgba(20,22,28,0.45)] ring-1 ring-white/15 backdrop-blur-md backdrop-saturate-150",
        "hover:scale-105 hover:bg-[rgba(20,22,28,0.65)]",
        "focus-visible:ring-2 focus-visible:ring-white/50",
        "[&_svg]:size-[42%]",
        className
      )}
      {...props}
    >
      {/* The play triangle is nudged right for optical centering inside the circle. */}
      {playing ? <Pause /> : <Play className="translate-x-[6%]" />}
    </button>
  )
}
