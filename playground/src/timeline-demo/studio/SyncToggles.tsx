import * as React from 'react'
import { Button, Toggle } from 'plantasia.space-design/react'
import { useQuantizedLaunch } from 'plantasia.space-design/react/timeline'

import type { StudioClock } from '../clock/use-studio-clock'

export interface SyncTogglesProps {
  clock: StudioClock
}

/**
 * SyncToggles — the sync / sync-play controls, driven by {@link useQuantizedLaunch} over the real
 * BeatTimeline. "Sync" toggles participation (peers exchange beat timelines over the BroadcastChannel
 * relay). "Sync play" performs a bar-quantized launch: it asks the timeline for the next bar boundary
 * and arms the local transport to START at that exact audio time — so two tabs that press it in the
 * same bar begin in phase (the §11 "bar-quantized join lands in phase" criterion, locally).
 */
export function SyncToggles({ clock }: SyncTogglesProps) {
  const launch = useQuantizedLaunch(clock.beat)
  const [countIn, setCountIn] = React.useState<number | null>(null)

  const syncPlay = async () => {
    await clock.resume() // resume the AudioContext on the gesture
    const result = launch.launch() // { startBeat, startAudioSec, countInBeats }
    setCountIn(result.countInBeats)
    // Arm the local transport to begin at the shared bar boundary (sample-accurate audio time).
    clock.transport.scheduleStateChange(result.startAudioSec, {
      playState: 'playing',
      positionSec: 0,
    })
  }

  return (
    <div className="sync">
      <Toggle
        size="sm"
        pressed={launch.enabled}
        onPressedChange={(on) => launch.setEnabled(on)}
        title="Toggle session participation"
      >
        SYNC {launch.enabled ? 'on' : 'off'}
      </Toggle>
      <Button size="sm" variant="outline" onClick={syncPlay} title="Bar-quantized launch (start in phase)">
        Sync play
      </Button>
      <span className="sync__meta">
        {launch.playingPeers.length} peer{launch.playingPeers.length === 1 ? '' : 's'} ·{' '}
        {launch.tempoBpm.toFixed(0)} BPM
        {countIn != null && <> · count-in {countIn.toFixed(1)}</>}
      </span>
    </div>
  )
}
