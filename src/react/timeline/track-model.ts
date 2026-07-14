// ─────────────────────────────────────────────────────────────────────────────
// track-model — the canonical, framework-free track model for the timeline kit.
// One source of truth for "which block lives on which track, and in what paint
// order". Kept side-effect-free and app-agnostic (like reorder.ts / quantize.ts)
// so every consumer (entangled-worlds studio, orbiters, …) shares ONE model and
// the timeline can be reused without forking this logic per app. The app owns
// only persistence + commits (ADR-003); this owns the math.
//
// Model:
//   track            = { id, kind, label?, color? }   // ordered; index 0 = TOP (highest z)
//   trackIdByElement = { [elementId]: trackId }        // membership
//   z-order          = track order (primary) + intra-track order (secondary)
// ─────────────────────────────────────────────────────────────────────────────

/** A positioned block on the timeline: its kind comes from `type`, span from start/duration. */
export interface TrackModelBlock {
  id: string
  type?: string
  startSec?: number
  durationSec?: number
}

/** A first-class, persisted track. */
export interface TrackModelTrack {
  id: string
  kind: string
  label?: string
  color?: string
}

/** A track grouped with its blocks (the kit's lane shape, minus app-specific decoration). */
export interface TrackModelLane extends TrackModelTrack {
  layerIds: string[]
  blocks: TrackModelBlock[]
  sortIndex: number
}

export type TrackIdByElement = Record<string, string>
export type KindStyles = Record<string, { label?: string; color?: string }>

/** A block's track KIND (attribution→text, cameraMove→world; otherwise the type, else 'visual'). */
export function visualKindFor(block: TrackModelBlock = { id: '' }): string {
  if (block.type === 'attribution') return 'text'
  if (block.type === 'cameraMove') return 'world'
  return ['text', 'shape', 'image', 'video'].includes(block.type ?? '') ? (block.type as string) : 'visual'
}

/** Single-letter code used to label an auto-derived lane (T1, S2, …). */
export function visualKindCode(kind: string): string {
  if (kind === 'text') return 'T'
  if (kind === 'shape') return 'S'
  if (kind === 'image') return 'I'
  if (kind === 'video') return 'V'
  if (kind === 'world') return 'W'
  return 'V'
}

/** Half-open time-range overlap test. */
export function timeRangesOverlap(a: TrackModelBlock = { id: '' }, b: TrackModelBlock = { id: '' }): boolean {
  const aStart = Math.max(0, Number(a.startSec) || 0)
  const bStart = Math.max(0, Number(b.startSec) || 0)
  const aEnd = aStart + Math.max(0, Number(a.durationSec) || 0)
  const bEnd = bStart + Math.max(0, Number(b.durationSec) || 0)
  return aStart < bEnd && bStart < aEnd
}

interface DeriveArgs {
  blocks?: TrackModelBlock[]
  orderedLayerIds?: string[]
  kindStyles?: KindStyles
}

/**
 * ONE-TIME migration: derive a stored track model from the legacy "kind + overlap" packing, so a
 * draft with no stored tracks loads with identical lanes + paint order. Deterministic and pure.
 *
 * Reproduces the legacy packer: iterate ids in `orderedLayerIds` (the z-stack, top-first); group by
 * kind; within a kind drop each block into the first non-overlapping lane, else open a new lane
 * (`visual-${kind}-${n}`). Track ORDER is seeded from `orderedLayerIds` (a lane's rank = the highest
 * z / lowest index of its members) so the two-level (track, intra) order reproduces the flat
 * layerOrder. Where the legacy order interleaved DIFFERENT kinds, a two-level order can only
 * approximate it — an intentional, documented consequence of "z = track order".
 */
export function deriveTracks({ blocks = [], orderedLayerIds = [], kindStyles = {} }: DeriveArgs = {}):
  { tracks: TrackModelTrack[]; trackIdByElement: TrackIdByElement } {
  const byId = new Map(blocks.map((b) => [b.id, b]))
  const lanes: { id: string; kind: string; members: string[]; topRank: number }[] = []
  const laneCountsByKind = new Map<string, number>()
  const trackIdByElement: TrackIdByElement = {}

  const seen = new Set<string>()
  const order: string[] = []
  for (const id of orderedLayerIds) { if (byId.has(id) && !seen.has(id)) { seen.add(id); order.push(id) } }
  for (const b of blocks) { if (!seen.has(b.id)) { seen.add(b.id); order.push(b.id) } }

  order.forEach((id, rank) => {
    const block = byId.get(id)
    if (!block) return
    const kind = visualKindFor(block)
    let lane = lanes.find((cand) => cand.kind === kind
      && !cand.members.some((m) => timeRangesOverlap(byId.get(m), block)))
    if (!lane) {
      const n = (laneCountsByKind.get(kind) || 0) + 1
      laneCountsByKind.set(kind, n)
      lane = { id: `visual-${kind}-${n}`, kind, members: [], topRank: rank }
      lanes.push(lane)
    }
    lane.members.push(id)
    trackIdByElement[id] = lane.id
  })

  lanes.sort((a, b) => a.topRank - b.topRank)

  const tracks: TrackModelTrack[] = lanes.map((lane) => {
    const style = kindStyles[lane.kind] || {}
    const parts = lane.id.split('-')
    const n = parts[parts.length - 1]
    return {
      id: lane.id,
      kind: lane.kind,
      label: style.label || `${visualKindCode(lane.kind)}${n}`,
      color: style.color || undefined,
    }
  })

  return { tracks, trackIdByElement }
}

interface GroupArgs {
  blocks?: TrackModelBlock[]
  tracks?: TrackModelTrack[]
  trackIdByElement?: TrackIdByElement
}

/**
 * Pure READ that replaces the legacy "kind + overlap" packer. Groups blocks under their STORED track,
 * in stored track order. Empty tracks are kept (they persist until deleted). A block whose `trackId`
 * is unknown/missing lands on the first track of its kind, else a synthetic fallback lane — so a
 * half-migrated/edited draft still renders without inventing persistence.
 */
export function groupElementsByTrack({ blocks = [], tracks = [], trackIdByElement = {} }: GroupArgs = {}):
  TrackModelLane[] {
  const lanesById = new Map<string, TrackModelLane>()
  const lanes: TrackModelLane[] = tracks.map((t) => {
    const lane: TrackModelLane = { ...t, layerIds: [], blocks: [], sortIndex: 0 }
    lanesById.set(t.id, lane)
    return lane
  })
  const firstLaneOfKind = (kind: string) => lanes.find((l) => l.kind === kind) || null

  let fallback: TrackModelLane | null = null
  for (const block of blocks) {
    let lane = lanesById.get(trackIdByElement[block.id])
    if (!lane) lane = firstLaneOfKind(visualKindFor(block)) ?? undefined
    if (!lane) {
      if (!fallback) {
        const kind = visualKindFor(block)
        fallback = { id: `visual-${kind}-orphan`, kind, label: `${visualKindCode(kind)}?`, layerIds: [], blocks: [], sortIndex: 0 }
        lanes.push(fallback)
        lanesById.set(fallback.id, fallback)
      }
      lane = fallback
    }
    lane.layerIds.push(block.id)
    lane.blocks.push(block)
  }

  return lanes.map((lane, index) => ({
    ...lane,
    blocks: lane.blocks
      .slice()
      .sort((a, b) => (Number(a.startSec) || 0) - (Number(b.startSec) || 0) || lane.layerIds.indexOf(a.id) - lane.layerIds.indexOf(b.id)),
    sortIndex: index,
  }))
}

interface PaintOrderArgs {
  tracks?: TrackModelTrack[]
  trackIdByElement?: TrackIdByElement
  intraOrderIds?: string[]
}

/**
 * Flat paint order (top-first) from track order + intra-track order. Tracks earlier in the array
 * paint on top; within a track, earlier in `intraOrderIds` paints on top. The single source of truth
 * for z-index — replaces a standalone global layer-order list.
 */
export function flatPaintOrder({ tracks = [], trackIdByElement = {}, intraOrderIds = [] }: PaintOrderArgs = {}):
  string[] {
  const rankOf = new Map(intraOrderIds.map((id, i) => [id, i]))
  const membersByTrack = new Map<string, string[]>(tracks.map((t) => [t.id, []]))
  const ids = [...intraOrderIds, ...Object.keys(trackIdByElement).filter((id) => !rankOf.has(id))]
  const seen = new Set<string>()
  for (const id of ids) {
    if (seen.has(id)) continue
    seen.add(id)
    const list = membersByTrack.get(trackIdByElement[id])
    if (list) list.push(id)
  }
  const flat: string[] = []
  for (const t of tracks) flat.push(...(membersByTrack.get(t.id) || []))
  return flat
}

/**
 * z-index map (id → number) from the flat paint order. Higher = painted on top, matching the legacy
 * `order.length - index + 1` formula so existing CSS expectations hold.
 */
export function zIndexByElement(args: PaintOrderArgs = {}): Map<string, number> {
  const flat = flatPaintOrder(args)
  const z = new Map<string, number>()
  flat.forEach((id, index) => { z.set(id, flat.length - index + 1) })
  return z
}
