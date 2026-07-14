"use client"

import * as React from 'react'

import { TransportButton } from '../../transport-button'

/**
 * A per-lane gutter toggle — the enable/disable control a track shows in its identity
 * column. The ICON is the lane's meaning, not a fixed speaker: audio lanes mute
 * (speaker), visual lanes show/hide (eye), automation lanes bypass (power). The kit
 * stays presentation-only — it renders the control and reports the new state; the app
 * owns what "off" does (silence, hide, bypass).
 */
export interface LaneToggle {
  /** Is the lane currently ON — audible / visible / enabled? */
  active: boolean
  /** Fired with the proposed new ON state. */
  onToggle: (active: boolean) => void
  /** Icon shown when the lane is ON. */
  iconOn: React.ReactNode
  /** Icon shown when the lane is OFF. */
  iconOff: React.ReactNode
  /** Accessible labels `[whenOn, whenOff]` — e.g. `['Hide track', 'Show track']`. */
  label?: [string, string]
}

/**
 * LaneToggleButton — renders a {@link LaneToggle} as the gutter toggle button. Pressed
 * (engaged) means the lane is OFF, matching the mute convention (a lit button = silenced).
 */
export function LaneToggleButton({ toggle }: { toggle: LaneToggle }) {
  return (
    <TransportButton
      kind="toggle"
      pressed={!toggle.active}
      onPressedChange={(off) => toggle.onToggle(!off)}
      aria-label={toggle.active ? toggle.label?.[0] : toggle.label?.[1]}
      className="size-6"
    >
      {toggle.active ? toggle.iconOn : toggle.iconOff}
    </TransportButton>
  )
}
