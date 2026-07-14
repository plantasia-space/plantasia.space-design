import type { ClipSpec } from 'plantasia.space-design/react/timeline'
import type { AudioClipSpec, CurveSpec } from 'plantasia.space-design/react/timeline'

// Two demo configs prove the acceptance criterion: an AUDIO-ONLY timeline and a MIXED
// (audio + video + image + shape + curve) timeline, each composed from only the track modules it uses.

export const DURATION_SEC = 32

// Deterministic fake peaks so captures are stable (no Math.random). A couple of layered sines + a
// slow envelope read like a music stem.
function makePeaks(n: number, seed = 1): number[] {
  const out: number[] = []
  for (let i = 0; i < n; i++) {
    const t = i / n
    const env = 0.35 + 0.65 * Math.sin(Math.PI * t) // fade up/down across the clip
    const detail =
      0.5 +
      0.3 * Math.sin(t * 47 * seed) +
      0.2 * Math.sin(t * 113 * seed + 1) +
      0.12 * Math.sin(t * 271 * seed + 2)
    out.push(Math.max(0.04, Math.min(1, env * Math.abs(detail))))
  }
  return out
}

export const audioClips: AudioClipSpec[] = [
  {
    id: 'a1',
    startSec: 0,
    endSec: 32,
    label: 'fade ▸ source-trim',
    peaks: makePeaks(160, 1),
    sourcePeaks: makePeaks(200, 1.4),
    fadeInSec: 2.2,
    fadeOutSec: 2.2,
  },
]

export const videoClips: ClipSpec[] = [
  { id: 'v1', startSec: 12, endSec: 20, label: 'intro' },
  { id: 'v2', startSec: 20, endSec: 30, label: 'bloom', selected: true },
]

export const imageClips: ClipSpec[] = [{ id: 'i1', startSec: 8, endSec: 13, label: 'image-qr' }]

export const shapeClips: ClipSpec[] = [
  { id: 's1', startSec: 6, endSec: 11, label: 'shape-qr-bg' },
  { id: 's2', startSec: 16, endSec: 24, label: 'hidden', hidden: true },
]

// The WORLD group collapses to a merged summary; these are the summary blocks (start/end in sec).
export const worldSummary: Array<{ startSec: number; endSec: number }> = [
  { startSec: 0, endSec: 4 },
  { startSec: 4.5, endSec: 7 },
  { startSec: 15, endSec: 21 },
]

// WORLD lanes — the scene's moves over time. A mix of region lanes (moon/sky appear & change)
// and automation lanes (camera dolly, light intensity), all reorderable as a group.
export const worldMoonClips: ClipSpec[] = [
  { id: 'wm1', startSec: 0, endSec: 4, label: 'moon rise' },
  { id: 'wm2', startSec: 15, endSec: 21, label: 'moon set' },
]
export const worldSkyClips: ClipSpec[] = [
  { id: 'ws1', startSec: 2, endSec: 9, label: 'dawn' },
  { id: 'ws2', startSec: 18, endSec: 28, label: 'dusk' },
]
export const worldCameraCurve: CurveSpec = {
  keyframes: [
    { t: 0, value: 0.15 }, { t: 7, value: 0.7 }, { t: 16, value: 0.45 }, { t: 24, value: 0.9 }, { t: 32, value: 0.6 },
  ],
}
export const worldLightCurve: CurveSpec = {
  keyframes: [
    { t: 0, value: 0.8 }, { t: 6, value: 0.3 }, { t: 14, value: 0.65 }, { t: 22, value: 0.2 }, { t: 32, value: 0.7 },
  ],
  strokeClassName: 'stroke-[#F0C24B]',
}

// CAPTURE — recorded automation, one lane PER parameter (each a single curve). Reorderable;
// each lane has a bypass (power) toggle. (Replaces the old single stacked-channel lane.)
export const captureLanes: Array<{ id: string; name: string; curve: CurveSpec }> = [
  { id: 'cap-intensity', name: 'Intensity', curve: { keyframes: [
    { t: 0, value: 0.2 }, { t: 6, value: 0.85 }, { t: 14, value: 0.4 }, { t: 22, value: 0.9 }, { t: 32, value: 0.5 },
  ], strokeClassName: 'stroke-primary' } },
  { id: 'cap-hue', name: 'Hue', curve: { keyframes: [
    { t: 0, value: 0.6 }, { t: 8, value: 0.2 }, { t: 16, value: 0.7 }, { t: 24, value: 0.3 }, { t: 32, value: 0.65 },
  ], strokeClassName: 'stroke-[#F0489F]' } },
  { id: 'cap-scale', name: 'Scale', curve: { keyframes: [
    { t: 0, value: 0.45 }, { t: 10, value: 0.75 }, { t: 18, value: 0.25 }, { t: 26, value: 0.8 }, { t: 32, value: 0.45 },
  ], strokeClassName: 'stroke-[#B9A7F0]' } },
  { id: 'cap-rotation', name: 'Rotation', curve: { keyframes: [
    { t: 0, value: 0.5 }, { t: 9, value: 0.15 }, { t: 17, value: 0.6 }, { t: 25, value: 0.35 }, { t: 32, value: 0.55 },
  ], strokeClassName: 'stroke-[#7BD389]' } },
]
