import * as React from 'react'
import { Button, ButtonGroup } from 'plantasia.space-design/react'

import { useStudioClock } from './clock/use-studio-clock'
import { StudioTimeline, type StudioVariant } from './studio/StudioTimeline'
import { WaveformZoomDemo } from './WaveformZoomDemo'
import { SlipDemo } from './SlipDemo'

/**
 * StudioTimelineDemo — the timeline kit's proving ground, mounted INSIDE the design-lib playground (not a
 * separate app) so it runs on the playground's real tokens + ThemePanel: the timeline's accent /
 * loop / waveform colours follow whichever of the 30+ presets is active, proving the kit reads on
 * any palette for real. The `.dark` wrapper makes the studio a dark surface so the accents read.
 *
 * It composes the headless clock engine + a real AudioContext backend + a BroadcastChannel
 * BeatTimeline + the design-lib timeline kit. Audio is dev-only (the playground isn't published).
 *
 * NOTE: no `.dark` (or any token) wrapper here — the demo inherits the active theme tokens that the
 * ThemePanel sets inline on <html>. Wrapping in `.dark` would re-declare --primary/--card/etc. from
 * the design-lib `.dark` block and clobber the chosen preset (it would stop adapting).
 */
export function StudioTimelineDemo() {
  const [variant, setVariant] = React.useState<StudioVariant>('mixed')
  const clock = useStudioClock({ bpm: 120, numerator: 4, denominator: 4 })

  return (
    <div className="tldemo">
      <div className="tldemo__bar">
        <p className="tldemo__lede">
          One <code>{'<Transport>'}</code> on a real <code>AudioContext</code>, a <code>BeatTimeline</code>{' '}
          over a <code>BroadcastChannel</code> relay (open a second tab to sync), and the kit composed from
          only the track modules each build uses. Press Play — the metronome is real audio. Switch the
          ThemePanel preset to recolour the whole timeline.
        </p>
        <ButtonGroup aria-label="Timeline build">
          {(['audio-only', 'mixed'] as const).map((v) => (
            <Button
              key={v}
              size="sm"
              variant={variant === v ? 'default' : 'ghost'}
              aria-pressed={variant === v}
              onClick={() => setVariant(v)}
            >
              {v === 'audio-only' ? 'Audio-only build' : 'Mixed build'}
            </Button>
          ))}
        </ButtonGroup>
      </div>
      {/* key=variant remounts so the metronome + selection reset cleanly per build */}
      <StudioTimeline key={variant} clock={clock} variant={variant} />
      <SlipDemo />
      <WaveformZoomDemo />
    </div>
  )
}
