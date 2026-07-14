import { AudioLines } from 'lucide-react'

import { ClipTrack, type ClipTrackProps } from './clip-track'
import { AudioClip, type AudioClipSpec } from '../components/audio-clip'

export interface AudioTrackProps extends Omit<ClipTrackProps, 'kind' | 'clips'> {
  /** Audio regions (with peaks + optional fades) — rendered as {@link AudioClip}s by default. */
  clips: AudioClipSpec[]
}

/**
 * AudioTrack — an audio lane: waveform regions with fades + a trim handle (real {@link AudioClip}s).
 * A thin, individually importable wrapper over {@link ClipTrack} with the audio identity. Override
 * `renderClip` to draw clips differently. Importing this never pulls the other track types.
 */
export function AudioTrack({ icon, onSelectClip, onMoveClip, onTrimClip, renderClip, ...props }: AudioTrackProps) {
  return (
    <ClipTrack
      kind="audio"
      icon={icon ?? <AudioLines className="size-4 flex-none text-primary" />}
      onSelectClip={onSelectClip}
      onMoveClip={onMoveClip}
      onTrimClip={onTrimClip}
      renderClip={
        renderClip ??
        ((clip, vp) => (
          <AudioClip
            clip={clip as AudioClipSpec}
            viewport={vp}
            onSelect={onSelectClip}
            onMove={onMoveClip}
            onTrim={onTrimClip}
          />
        ))
      }
      {...props}
    />
  )
}
