'use client'

import { Moon, Sun, Tally1, Tally2, Tally3 } from 'lucide-react'
import * as React from 'react'

import { Badge } from '../badge'
import { Icon } from '../icons/Icon'
import type { IconName } from '../icons/manifest.generated'
import { cn } from '../utils'

/**
 * How a released Orbiter is built, read from its release (`metadata.orbiterSession`) and drawn in
 * the Orbiter card's details: one body in a hexagon (the cover's own shape) with its three axes
 * leaving it, each ending in its name, and under it a tally per dimension.
 *
 * The reader needs two things only the app has: the Orbiters module catalog reduced to what a card
 * needs (each module's kind, what an instrument plays, each parameter's caption), and how a look's
 * theme reference resolves to colours (`themeRefColors` from `plantasia.space-design/theme`, which
 * stays out of this chunk so the catalog is not shipped twice).
 */

const BODY_IDS = ['world', 'moon', 'star'] as const
const AXIS_IDS = ['x', 'y', 'z'] as const
type BodyId = (typeof BODY_IDS)[number]
type AxisId = (typeof AXIS_IDS)[number]

/** One module of the catalog, as a card needs it. */
export type OrbiterModuleEntry = {
  kind: 'generator' | 'midi' | 'instrument' | 'effect' | 'scene'
  plays?: 'notes' | 'track'
  params: Record<string, string>
}
export type OrbiterModuleCatalog = Record<string, OrbiterModuleEntry>

type Colors = { primary: string; secondary: string }
export type OrbiterArchitectureDimension = {
  id: string
  colors: Colors
  /** What each axis is called; null when it moves nothing. */
  axes: Record<AxisId, string | null>
}
export type OrbiterArchitectureBody = { id: BodyId; dimensions: OrbiterArchitectureDimension[] }
export type OrbiterArchitecture = {
  /** What World I's instrument plays is what the Orbiter is: notes, or an audio. */
  plays: 'notes' | 'audio' | null
  bodies: OrbiterArchitectureBody[]
}

export interface ReadOrbiterArchitectureOptions {
  modules: OrbiterModuleCatalog
  /** A look's theme reference → its colours (`themeRefColors(themeCatalog, ref)`). */
  themeColors: (ref: string | undefined) => { primary?: string; secondary?: string; highlight?: string }
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value)

/** `ps.stepSequencer` → "Step sequencer". */
const wordsOf = (id: string): string => {
  const words = id
    .replace(/^.*\./, '')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase()
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : id
}

/**
 * What a mapping's `module` names when it is no slot of the dimension (the Star's): its Main mix,
 * or an axis of a World or Moon dimension. A visual slot's id ends as none of a sound slot's does.
 */
const STAR_MIXER = 'mixer'
const BODY_AXIS_REF = /^(world|moon)\.(I|II|III)$/
const VISUAL_SLOT_ID = /\.visual\.\d+$/

const rackOf = (dimension: Record<string, unknown>, domain: 'sound' | 'visual'): unknown[] => {
  const held = dimension[domain]
  return isRecord(held) && Array.isArray(held.rack) ? held.rack : []
}

/** A parameter's caption as the Studio shows it ("Cutoff"); an unknown module's is its key's words. */
function captionOf(modules: OrbiterModuleCatalog, dimension: Record<string, unknown>, module: unknown, parameter: string): string {
  if (typeof module !== 'string') return wordsOf(parameter)
  if (BODY_AXIS_REF.test(module)) return parameter.toUpperCase()
  const slot =
    module === STAR_MIXER
      ? null
      : rackOf(dimension, VISUAL_SLOT_ID.test(module) ? 'visual' : 'sound').find(
          (held) => isRecord(held) && held.slotId === module
        )
  const moduleId = module === STAR_MIXER ? STAR_MIXER : isRecord(slot) ? slot.moduleId : null
  const params = typeof moduleId === 'string' ? modules[moduleId]?.params : undefined
  const caption = params && Object.prototype.hasOwnProperty.call(params, parameter) ? params[parameter] : null
  return caption || wordsOf(parameter)
}

/** The look's colours the card draws with: its own where it has them, else its theme's (as the Studio resolves it). */
function colorsOf(themeColors: ReadOrbiterArchitectureOptions['themeColors'], panel: unknown): Colors {
  const look = isRecord(panel) ? panel : {}
  const style = themeColors(typeof look.theme === 'string' ? look.theme : undefined)
  const own = isRecord(look.colors) ? look.colors : {}
  const pick = (key: string, fallback: string | undefined, last: string) =>
    typeof own[key] === 'string' ? (own[key] as string) : (fallback ?? last)
  return {
    primary: pick('primary', style.primary, '#ffffff'),
    secondary: pick('secondary', style.secondary, '#000000'),
  }
}

/** The architecture a release keeps, or null when it has none (released before it was kept). */
export function readOrbiterArchitecture(
  metadata: Record<string, unknown> | null | undefined,
  { modules, themeColors }: ReadOrbiterArchitectureOptions
): OrbiterArchitecture | null {
  const session = metadata?.['orbiterSession']
  if (!isRecord(session) || !isRecord(session.bodies)) return null
  const sharedPanel = isRecord(session.look) ? session.look.panel : null
  const bodies: OrbiterArchitectureBody[] = []
  let plays: OrbiterArchitecture['plays'] = null

  for (const id of BODY_IDS) {
    const body = session.bodies[id]
    const list = isRecord(body) && Array.isArray(body.dimensions) ? body.dimensions : []
    const dimensions: OrbiterArchitectureDimension[] = []
    for (const raw of list) {
      if (!isRecord(raw) || raw.enabled === false || typeof raw.id !== 'string') continue
      let slots = 0
      for (const slot of rackOf(raw, 'sound')) {
        if (!isRecord(slot) || typeof slot.moduleId !== 'string') continue
        slots += 1
        const entry = modules[slot.moduleId] ?? null
        if (id === 'world' && raw.id === 'I' && entry?.plays && !plays) {
          plays = entry.plays === 'track' ? 'audio' : 'notes'
        }
      }
      if (!slots) continue
      // An axis the author named keeps that name; one they did not is named after what it drives:
      // its first parameter's caption, "+n" for the rest (as the Studio names it).
      const axes: Record<AxisId, string | null> = { x: null, y: null, z: null }
      for (const axis of AXIS_IDS) {
        const entry = isRecord(raw.axes) ? raw.axes[axis] : null
        if (!isRecord(entry)) continue
        const driven = (Array.isArray(entry.mappings) ? entry.mappings : []).filter(
          (mapping): mapping is Record<string, unknown> & { parameter: string } =>
            isRecord(mapping) && typeof mapping.parameter === 'string'
        )
        const own = typeof entry.name === 'string' ? entry.name.trim() : ''
        if (own) axes[axis] = own
        else if (driven.length) {
          const first = captionOf(modules, raw, driven[0].module, driven[0].parameter)
          axes[axis] = driven.length > 1 ? `${first} +${driven.length - 1}` : first
        }
      }
      const ownPanel = isRecord(raw.look) ? raw.look.panel : null
      dimensions.push({ id: raw.id, colors: colorsOf(themeColors, ownPanel ?? sharedPanel), axes })
    }
    if (dimensions.length) bodies.push({ id, dimensions })
  }

  return bodies.length ? { plays, bodies } : null
}

const BADGE_SIZE = 'inline-flex items-center gap-1.5 px-2.5 py-1 text-xs leading-none'
/** The Studio's own icons for what an Orbiter plays (its first choice). */
const PLAYS_ICON: Record<'notes' | 'audio', IconName> = { notes: 'module-keys', audio: 'track' }

/** What the Orbiter plays, for the card's badge row. `label` is the translated word (Notes, Audio). */
export function OrbiterPlaysBadge({ plays, label, className }: { plays: 'notes' | 'audio'; label: string; className?: string }) {
  return (
    <Badge tone="neutral" className={cn(BADGE_SIZE, className)} data-slot="orbiter-plays-badge">
      <Icon name={PLAYS_ICON[plays]} aria-hidden className="h-3.5 w-3.5" />
      {label}
    </Badge>
  )
}

/** The Orbiter's own marks: a tally per dimension, and each body's glyph. */
const DIMENSION_IDS = ['I', 'II', 'III'] as const
const TALLY = [Tally1, Tally2, Tally3]
const BodyGlyph = ({ body }: { body: BodyId }) =>
  body === 'star' ? (
    <Sun aria-hidden className="block h-full w-full" strokeWidth={1.75} />
  ) : body === 'moon' ? (
    <Moon aria-hidden className="block h-full w-full" strokeWidth={1.75} />
  ) : (
    <Icon name="entangled-world" aria-hidden className="block h-full w-full" />
  )

/**
 * The hexagon, and where each axis leaves the body and ends, in the drawing's own 300 x 176. The
 * labels are placed in parts of that box, so the drawing shrinks with a card narrower than it. Their
 * type keeps its size: a name too long for its place is cut (two lines beside the hexagon, one
 * above it) and reads whole on hover.
 */
const HEXAGON = '150,26 204,57 204,119 150,150 96,119 96,57'
const ARMS: Record<AxisId, { x1: number; y1: number; x2: number; y2: number; label: string }> = {
  x: { x1: 127.5, y1: 101, x2: 96, y2: 119, label: 'left-0 top-[63.6%] w-[29.3%] line-clamp-2 text-right' },
  y: { x1: 150, y1: 62, x2: 150, y2: 26, label: 'inset-x-0 top-0.5 line-clamp-1 text-center' },
  z: { x1: 172.5, y1: 101, x2: 204, y2: 119, label: 'left-[70.7%] top-[63.6%] w-[29.3%] line-clamp-2 text-left' },
}

export interface OrbiterArchitectureLabels {
  /** A body's name, for its button ("World", "Moon", "Star"). */
  body: Record<BodyId, string>
  /** A dimension's name for its tally ("Dimension I"). */
  dimension: (id: string) => string
}

export function OrbiterArchitectureDetails({
  architecture,
  labels,
}: {
  architecture: OrbiterArchitecture
  labels: OrbiterArchitectureLabels
}) {
  const { bodies } = architecture
  const [bodyId, setBodyId] = React.useState<BodyId>(bodies[0].id)
  const [dimensionId, setDimensionId] = React.useState<string | null>(null)
  const body = bodies.find((b) => b.id === bodyId) ?? bodies[0]
  const dimension = body.dimensions.find((d) => d.id === dimensionId) ?? body.dimensions[0]
  const ink = dimension.colors.primary

  return (
    <div data-slot="orbiter-architecture" className="flex w-full flex-col items-center gap-2.5" style={{ color: ink }}>
      <div className="relative aspect-[300/176] w-full max-w-[300px]">
        <svg aria-hidden viewBox="0 0 300 176" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor">
          <polygon points={HEXAGON} strokeWidth={1.5} strokeOpacity={0.45} />
          {AXIS_IDS.map((axis) => (
            <line
              key={axis}
              x1={ARMS[axis].x1}
              y1={ARMS[axis].y1}
              x2={ARMS[axis].x2}
              y2={ARMS[axis].y2}
              strokeWidth={2}
              className={dimension.axes[axis] ? undefined : 'stroke-border'}
            />
          ))}
        </svg>
        <span className="-translate-x-1/2 -translate-y-1/2 absolute top-1/2 left-1/2 grid aspect-square w-[10%] overflow-hidden">
          <BodyGlyph body={body.id} />
        </span>
        {/* The hexagon is the body's button: each press shows the next body. */}
        <button
          type="button"
          title={labels.body[body.id]}
          aria-label={labels.body[body.id]}
          disabled={bodies.length < 2}
          onClick={() => {
            // Each body opens on its first dimension: a pick belongs to the body it was made on.
            setBodyId(bodies[(bodies.indexOf(body) + 1) % bodies.length].id)
            setDimensionId(null)
          }}
          className="absolute top-[14.8%] left-[32%] h-[70.4%] w-[36%] [clip-path:polygon(50%_0%,100%_25%,100%_75%,50%_100%,0%_75%,0%_25%)] enabled:cursor-pointer enabled:hover:bg-foreground/5 focus-visible:bg-foreground/10 focus-visible:outline-none"
        />
        {AXIS_IDS.map((axis) => {
          const name = dimension.axes[axis]
          return (
            <span
              key={axis}
              title={name ?? undefined}
              className={cn(
                'absolute text-xs leading-tight [overflow-wrap:anywhere]',
                ARMS[axis].label,
                name ? 'text-foreground' : 'text-muted-foreground/50'
              )}
            >
              <span className="font-semibold font-title" style={name ? { color: ink } : undefined}>
                {axis.toUpperCase()}
              </span>
              {name ? ` · ${name}` : null}
            </span>
          )
        })}
      </div>

      {/* The dimensions this body has, each in its own colours. */}
      <div className="flex justify-center gap-0.5">
        {body.dimensions.map((d) => {
          const Tally = TALLY[DIMENSION_IDS.indexOf(d.id as (typeof DIMENSION_IDS)[number])]
          const active = d.id === dimension.id
          return (
            <button
              key={d.id}
              type="button"
              title={labels.dimension(d.id)}
              aria-label={labels.dimension(d.id)}
              aria-pressed={active}
              onClick={() => setDimensionId(d.id)}
              className={cn(
                'grid h-[38px] w-10 cursor-pointer place-items-center border-transparent border-b-2',
                active ? 'border-current' : 'opacity-60 hover:opacity-100'
              )}
              style={{ color: d.colors.primary }}
            >
              {Tally ? <Tally aria-hidden className="h-5 w-5" strokeWidth={2.25} /> : d.id}
            </button>
          )
        })}
      </div>
    </div>
  )
}
