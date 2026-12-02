"use client"

import * as React from 'react'

import { cn } from '../../utils'
import { Waveform } from './waveform'
import { useResolvedViewport } from './timeline-viewport'
import { useBlockGesture, type BlockGeometry } from '../hooks/use-block-gesture'
import type { ClipSpec, TimelineViewportValue } from '../types'

export interface AudioClipSpec extends ClipSpec {
  /** Active-region amplitudes in [0,1]. */
  peaks: number[]
  /** Optional full-source amplitudes drawn dimmed behind the region (the "source-trim" look). */
  sourcePeaks?: number[]
  /** Fade-in / fade-out lengths in seconds (rendered as envelopes). */
  fadeInSec?: number
  fadeOutSec?: number
}

export interface AudioClipProps extends Omit<React.ComponentProps<'div'>, 'id' | 'onSelect'> {
  clip: AudioClipSpec
  viewport?: TimelineViewportValue | null
  onSelect?: (id: string, additive: boolean) => void
  /** Drag the body to move — proposed `{startSec,endSec}` (app commits). Enables body grab. */
  onMove?: (id: string, next: BlockGeometry) => void
  /** Drag an edge to trim — proposed seconds for the dragged edge (app commits). */
  onTrim?: (id: string, edge: 'start' | 'end', sec: number) => void
  /** Show the right-edge trim handle (default true). */
  trimHandle?: boolean
}

/**
 * AudioClip — an audio region on a lane: the active {@link Waveform} over a dimmed full-source
 * waveform, with fade-in/out envelopes and a right-edge trim handle, positioned through the shared
 * viewport. Token-colored (accent), so it reads on any palette. Presentation only — trim/fade/move
 * DECISIONS live app-side; this emits `onSelect` and draws the state it's given.
 */
export function AudioClip({ clip, viewport, onSelect, onMove, onTrim, trimHandle = true, className, style, ...props }: AudioClipProps) {
  const vp = useResolvedViewport(viewport)
  // Wider min floor than a plain clip so the waveform + fade envelopes stay legible.
  const { left, width } = vp.rectFor(clip.startSec, clip.endSec, 4)
  const fadeInPx = clip.fadeInSec ? vp.durToPx(clip.fadeInSec) : 0
  const fadeOutPx = clip.fadeOutSec ? vp.durToPx(clip.fadeOutSec) : 0

  const gesture = useBlockGesture({
    id: clip.id,
    startSec: clip.startSec,
    endSec: clip.endSec,
    viewport: vp,
    onMove,
    onTrim,
    onSelect,
  })

  return (
    <div
      data-slot="audio-clip"
      data-clip-id={clip.id}
      data-selected={!!clip.selected}
      data-dragging={gesture.dragging || undefined}
      role="button"
      tabIndex={0}
      onPointerDown={gesture.bodyProps.onPointerDown}
      onClick={gesture.bodyProps.onClick}
      className={cn(
        'absolute top-1/2 -translate-y-1/2 overflow-hidden rounded-md border outline-none',
        'h-[calc(100%-16px)]',
        onMove && 'cursor-grab data-[dragging]:cursor-grabbing',
        clip.selected ? 'border-primary' : 'border-primary/25',
        'bg-primary/5 focus-visible:ring-2 focus-visible:ring-highlight',
        className,
      )}
      style={{ left, width, ...style }}
      {...props}
    >
      {/* dimmed full source behind */}
      {clip.sourcePeaks && (
        <div className="absolute inset-x-0 top-1/2 h-[70%] -translate-y-1/2 opacity-25">
          <Waveform peaks={clip.sourcePeaks} className="fill-muted-foreground" />
        </div>
      )}
      {/* active region waveform */}
      <div className="absolute inset-x-0 top-1/2 h-[70%] -translate-y-1/2 opacity-90">
        <Waveform peaks={clip.peaks} />
      </div>
      {/* fade envelopes */}
      {fadeInPx > 0 && (
        <div
          className="absolute inset-y-0 left-0 bg-gradient-to-r from-background/70 to-transparent"
          style={{ width: fadeInPx }}
        />
      )}
      {fadeOutPx > 0 && (
        <div
          className="absolute inset-y-0 right-0 bg-gradient-to-l from-background/70 to-transparent"
          style={{ width: fadeOutPx }}
        />
      )}
      {clip.label && (
        <span className="absolute left-2 top-1 font-mono text-[8px] text-primary">{clip.label}</span>
      )}
      {/* start-edge trim grab (thin, only when trimmable) */}
      {gesture.trimStartProps && (
        <span
          data-slot="audio-clip-trim"
          data-edge="start"
          {...gesture.trimStartProps}
          onClick={(e) => e.stopPropagation()}
          className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize rounded-l-md hover:bg-primary/40"
        />
      )}
      {trimHandle && (
        <span
          data-slot="audio-clip-trim"
          data-edge="end"
          {...(gesture.trimEndProps ?? {})}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            'absolute inset-y-2 right-0 flex w-2 items-center justify-center rounded-l-none rounded-r-md bg-primary',
            onTrim && 'cursor-ew-resize',
          )}
        >
          <span className="h-3.5 w-px bg-background/60" />
        </span>
      )}
    </div>
  )
}
