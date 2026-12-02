/**
 * The plant loaders, the Terminal words and Orchidea's orbs. Pick the colour (an entity, or plain
 * ink); every figure on the tab takes it.
 */
import * as React from 'react'
import { BudOrb, Button, PlantLoader, StepOrb, TerminalLabel } from 'plantasia.space-design/react'
import {
  animateCanvas,
  entityColor,
  mountPlantLoader,
  PLANT_NAMES,
  PLANTS,
  type LoaderEntity,
  type LoaderKind,
  type PlantName,
  type StepOrbKind,
} from 'plantasia.space-design/loaders'

const KINDS: [LoaderKind, string, string, string][] = [
  ['connecting', 'Seedhead', 'Connecting, opening a page, the boot, many things arriving', 'Connecting...'],
  ['creating', 'Sprout', 'Making something new: an Orbiter, a world, a release', 'Creating your Orbiter...'],
  ['waiting', 'Tendril', 'Waiting on someone else: a payment, a sign-in, an email link', 'Confirming payment...'],
  ['orchidea', 'Bloom', 'Orchidea opening', 'Opening Orchidea...'],
]

// The Orbiter's boot steps, as the app writes them.
const BOOT = ['Loading Track Data...', 'Loading Orbiter...', 'Loading 3D Model...', 'Finalizing User Interface...', 'Ready']

const ORBS: [StepOrbKind, string, string][] = [
  ['scan', 'Scan', 'A step that reads'],
  ['shape', 'Shape', 'A step that changes something'],
  ['compose', 'Compose', 'A step that makes something new'],
  ['constellation', 'Constellation', 'Loading conversations'],
  ['breath', 'Breath', 'Waiting for your OK'],
]

const ENTITIES: (LoaderEntity | null)[] = [null, 'orbiter', 'world', 'collection', 'track', 'clip']

const card: React.CSSProperties = {
  border: '1px solid var(--border)',
  borderRadius: 8,
  padding: 16,
  display: 'grid',
  gap: 12,
  justifyItems: 'center',
  textAlign: 'center',
}
const dim: React.CSSProperties = { fontSize: 12, color: 'var(--muted-foreground)', margin: 0 }
const h: React.CSSProperties = { fontFamily: 'var(--font-mono)', fontSize: '0.8rem', margin: '2rem 0 0.75rem' }

function useCycle(lines: string[], every: number): string {
  const [k, setK] = React.useState(0)
  React.useEffect(() => {
    const id = window.setInterval(() => setK((n) => n + 1), every)
    return () => window.clearInterval(id)
  }, [every])
  return lines[k % lines.length]
}

function PlantFigure({ plant, size, entity }: { plant: PlantName; size: number; entity: LoaderEntity | null }) {
  const ref = React.useRef<HTMLCanvasElement | null>(null)
  React.useEffect(() => {
    if (!ref.current) return
    const figure = animateCanvas(ref.current, { draw: PLANTS[plant], size })
    return () => figure.destroy()
    // The entity sets the canvas colour; a new figure reads the new ink.
  }, [plant, size, entity])
  return <canvas ref={ref} aria-label={plant} style={{ color: entity ? entityColor(entity) : undefined }} />
}

function PlainJsLoader({ entity }: { entity: LoaderEntity | null }) {
  const host = React.useRef<HTMLDivElement | null>(null)
  React.useEffect(() => {
    const el = host.current
    if (!el) return
    const loader = mountPlantLoader(el, { kind: 'connecting', size: 96, entity: entity ?? undefined, label: BOOT[0] })
    let k = 0
    const id = window.setInterval(() => loader.setLabel(BOOT[++k % BOOT.length]), 2400)
    return () => {
      window.clearInterval(id)
      loader.destroy()
    }
  }, [entity])
  return <div ref={host} style={{ fontSize: 18 }} />
}

export function PlantLoadersDemo() {
  const [entity, setEntity] = React.useState<LoaderEntity | null>('orbiter')
  const [appearance, setAppearance] = React.useState(0)
  const [budOpen, setBudOpen] = React.useState(false)
  const boot = useCycle(BOOT, 2400)
  const e = entity ?? undefined

  return (
    <div style={{ maxWidth: 1100 }}>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <span style={dim}>Colour</span>
        {ENTITIES.map((x) => (
          <Button key={x ?? 'ink'} size="sm" variant={x === entity ? 'default' : 'outline'} onClick={() => setEntity(x)}>
            {x ?? 'ink'}
          </Button>
        ))}
      </div>

      <h2 style={h}>The four kinds and their plants · 96 / 48 / 24 / 16 px</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16 }}>
        {KINDS.map(([kind, name, use, words]) => (
          <article key={kind} style={card}>
            <PlantLoader kind={kind} size={96} entity={e} label={words} style={{ fontSize: 14 }} />
            <div style={{ display: 'flex', gap: 14, alignItems: 'end' }}>
              {[48, 24, 16].map((s) => (
                <PlantLoader key={s} kind={kind} size={s} entity={e} aria-label={name} />
              ))}
            </div>
            <b>{name}</b>
            <p style={dim}>
              <code>kind="{kind}"</code> · {use}
            </p>
          </article>
        ))}
      </div>

      <h2 style={h}>Every plant · the random pool when no kind is given</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 16 }}>
        {PLANT_NAMES.map((p) => (
          <article key={p} style={card}>
            <PlantFigure plant={p} size={96} entity={entity} />
            <div style={{ display: 'flex', gap: 14, alignItems: 'end' }}>
              {[48, 24, 16].map((sz) => (
                <PlantFigure key={sz} plant={p} size={sz} entity={entity} />
              ))}
            </div>
            <b style={{ textTransform: 'capitalize' }}>{p}</b>
          </article>
        ))}
      </div>

      <h2 style={h}>Random: picked once per appearance, never the same twice in a row</h2>
      <div style={{ ...card, justifyItems: 'center' }}>
        <PlantLoader key={appearance} size={96} entity={e} label="Loading..." style={{ fontSize: 16 }} />
        <Button size="sm" variant="outline" onClick={() => setAppearance((n) => n + 1)}>
          Show it again
        </Button>
      </div>

      <h2 style={h}>As a page loader: the Orbiter's boot words in Terminal</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <div style={{ ...card, minHeight: 240, alignContent: 'center' }}>
          <PlantLoader kind="connecting" size={96} entity={e} label={boot} style={{ fontSize: 18 }} />
          <p style={dim}>React: PlantLoader</p>
        </div>
        <div style={{ ...card, minHeight: 240, alignContent: 'center' }}>
          <PlainJsLoader entity={entity} />
          <p style={dim}>Plain JS, before React: mountPlantLoader</p>
        </div>
      </div>

      <h2 style={h}>Orchidea's orbs · 64 and 20 px</h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 16 }}>
        <article style={card}>
          <BudOrb size={64} entity={e} open={budOpen} />
          <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
            <BudOrb entity={e} open={budOpen} />
            {budOpen ? 'Done' : 'Thinking'}
          </span>
          <b>Bud</b>
          <p style={dim}>Orchidea is thinking; a finished request ends on the open bud</p>
          <Button size="sm" variant="outline" onClick={() => setBudOpen((o) => !o)}>
            {budOpen ? 'Close' : 'Open (done)'}
          </Button>
        </article>
        {ORBS.map(([kind, name, use]) => (
          <article key={kind} style={card}>
            <StepOrb kind={kind} size={64} entity={e} />
            <span style={{ display: 'inline-flex', gap: 8, alignItems: 'center', fontSize: 13 }}>
              <StepOrb kind={kind} entity={e} />
              {use}
            </span>
            <b>{name}</b>
          </article>
        ))}
      </div>

      <h2 style={h}>TerminalLabel alone</h2>
      <div style={card}>
        <TerminalLabel text={boot} style={{ fontSize: 15 }} />
      </div>
    </div>
  )
}
