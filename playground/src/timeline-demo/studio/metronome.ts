import type { Transport } from 'entangled-worlds-orbiters-shared/clock'
import type { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical'

export interface MetronomeOptions {
  /** Total beats to schedule clicks for (e.g. bars × beatsPerBar). */
  totalBeats: number
  /** Accent (brighter/louder) every N beats — the downbeat (default = beatsPerBar). */
  accentEvery: number
}

/**
 * scheduleMetronome — arm one click voice per beat on the transport. The transport arms each event
 * ahead of its deadline via the audio backend and re-arms it on loop, so a fixed set of beat events
 * yields a steady click that also loops. Returns a cleanup that unschedules every armed click.
 *
 * Pure scheduling over the engine — no timing of its own; beat→seconds comes from the projection.
 */
export function scheduleMetronome(
  transport: Transport,
  projection: MusicalProjection,
  { totalBeats, accentEvery }: MetronomeOptions,
): () => void {
  const ids: number[] = []
  for (let beat = 0; beat < totalBeats; beat++) {
    const atSec = projection.beatsToSeconds(beat)
    const accent = accentEvery > 0 && beat % accentEvery === 0
    const id = transport.schedule({
      atSec,
      // `fire` runs on the audio clock at occurrence — a hook for a visual flash. The sound itself
      // is synthesized by the backend's armAt from this payload; nothing needed here.
      fire: () => {},
      payload: { kind: 'click', accent },
    })
    ids.push(id)
  }
  return () => {
    for (const id of ids) transport.unschedule(id)
  }
}
