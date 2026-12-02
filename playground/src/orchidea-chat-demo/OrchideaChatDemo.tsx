/**
 * OrchideaChat + Orchidea + FloatingDock demo. Left: the side panel. Right: a page frame (its `transform`
 * makes it the floating dock's containing block) with the orchid floating in a corner; click it to
 * open the window, drag it to another corner. The mood row drives both figures.
 */
import * as React from 'react'
import {
  UpsellCard,
  OrchideaChat,
  OrchideaChatComposer,
  OrchideaChatConfirm,
  OrchideaChatFeed,
  OrchideaChatHeader,
  OrchideaChatMessage,
  OrchideaChatNotice,
  OrchideaChatSteps,
  OrchideaChatWait,
  Button,
  CreditUsageMenu,
  FloatingDock,
  FloatingDockHome,
  ModelPicker,
  Orchidea,
  type OrchideaMood,
} from '../../../src/react'
import { CREDITS, CREDIT_LABELS } from '../credits-demo/CreditsDemo'

const MOODS: OrchideaMood[] = ['asleep', 'idle', 'listening', 'thinking', 'acting', 'asking', 'done']
// The shape of a service's `allowedSkus` in the services catalog.
const MODELS = [
  { sku: 'anthropic:claude-haiku-5-5', label: 'Sunlight', price: { typical: 2, hold: 5 } },
  { sku: 'anthropic:claude-sonnet-5-5', label: 'Twilight', price: { typical: 25, hold: 89 } },
  { sku: 'anthropic:claude-opus-5-5', label: 'Midnight', price: { typical: 44, hold: 158 } },
]
const priceWords = { credits: (n: number) => (n === 1 ? '1 credit' : `${n} credits`), upTo: (n: number) => `up to ${n}` }

function Conversation({ mood }: { mood: OrchideaMood }) {
  return (
    <OrchideaChatFeed>
      <OrchideaChatMessage from="person">Add a warm reverb after the player and let X open its size.</OrchideaChatMessage>
      {mood === 'thinking' ? <OrchideaChatWait place="orbiter">Thinking</OrchideaChatWait> : null}
      <OrchideaChatSteps
        title="Working · 3 of 4"
        place="orbiter"
        steps={[
          { id: '1', label: 'Found reverbs', detail: 'warm', state: 'done', kind: 'query' },
          { id: '2', label: 'Added Reverb', detail: 'after Audio player', state: 'done', kind: 'mutation' },
          { id: '3', label: 'Reverb · Mix', detail: '35 %', state: 'done', kind: 'mutation' },
          {
            id: '4',
            label: 'Mapping X → Reverb · Size',
            state: 'running',
            kind: mood === 'acting' ? 'mutation' : mood === 'listening' ? 'generative' : 'query',
          },
        ]}
      />
      {mood === 'asking' ? (
        <OrchideaChatConfirm
          place="orbiter"
          kicker="Needs your OK"
          title='Replace the rack with "Dust Loop"'
          description="Audio player, Reverb and their mappings go away. You can undo it."
          confirmLabel="Allow"
          cancelLabel="Skip"
          destructive
          onConfirm={() => {}}
          onCancel={() => {}}
        />
      ) : null}
      {mood === 'done' ? <OrchideaChatWait open place="orbiter">Done</OrchideaChatWait> : null}
      {mood === 'done' ? (
        <OrchideaChatMessage from="orchidea">Reverb is after the Audio player at 35 % mix. Turning X opens its size.</OrchideaChatMessage>
      ) : null}
    </OrchideaChatFeed>
  )
}

function Composer() {
  const [text, setText] = React.useState('')
  const [model, setModel] = React.useState('anthropic:claude-sonnet-5-5')
  return (
    <>
    <OrchideaChatComposer
      value={text}
      onValueChange={setText}
      onSubmit={() => setText('')}
      placeholder="Ask Orchidea…"
      inputLabel="Message"
      sendLabel="Send"
      stopLabel="Stop"
      tools={
        <>
          <ModelPicker size="sm" side="top" className="w-auto flex-none" options={MODELS} value={model} onValueChange={setModel} priceWords={priceWords} />
          <CreditUsageMenu size="sm" credits={CREDITS} labels={CREDIT_LABELS} title="AI credits" remainingLabel={(n) => `${n} credits left`} buyHref="#" buyLabel="Get credits" />
        </>
      }
    />
    </>
  )
}

/**
 * A dock with a home: a page frame with a sidebar whose footer holds the orchid's home. It starts
 * there and follows the sidebar as it widens; drag it out to float it, drop it back on the home (or
 * press the dot left there) to dock it again.
 */
function HomeDemo({ mood }: { mood: OrchideaMood }) {
  const [open, setOpen] = React.useState(false)
  const [wide, setWide] = React.useState(false)
  const [sidebar, setSidebar] = React.useState(true)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        <Button size="sm" variant="outline" onClick={() => setWide(!wide)}>{wide ? 'rail' : 'expand'} sidebar</Button>
        <Button size="sm" variant="outline" onClick={() => setSidebar(!sidebar)}>{sidebar ? 'remove' : 'add'} sidebar</Button>
      </div>
      <div data-testid="home-frame" style={{ position: 'relative', display: 'flex', height: 620, border: '1px solid #333', background: '#050505', transform: 'translateZ(0)' }}>
        {sidebar ? (
          <div style={{ width: wide ? 240 : 48, transition: 'width 200ms', borderRight: '1px solid #333', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', padding: 6 }}>
            <FloatingDockHome name="playground-orchidea" returnLabel="Bring Orchidea back" />
          </div>
        ) : null}
        <FloatingDock home="playground-orchidea" placement="free" defaultCorner="bottom-left" storageKey="playground.orchidea-chat.home">
          {(corner) => (
            <div style={{ display: 'flex', gap: 8, flexDirection: corner.startsWith('bottom') ? 'column-reverse' : 'column', alignItems: corner.endsWith('right') ? 'flex-end' : 'flex-start' }}>
              <Button variant="secondary" size="icon" data-floating-dock-handle aria-label="Ask Orchidea" aria-expanded={open} className="size-9 rounded-full shadow-lg" onClick={() => setOpen(!open)}>
                <Orchidea mood={open ? mood : 'idle'} size={24} />
              </Button>
              {open ? (
                <OrchideaChat layout="window" aria-label="Orchidea" style={{ height: 'min(460px, var(--floating-dock-room, 100%))' }}>
                  <OrchideaChatHeader figure={<Orchidea mood={mood} size={48} />} name="Orchidea" showName={false} status={mood}
                    trailing={<Button variant="ghost" size="icon" aria-label="Minimise" onClick={() => setOpen(false)}>—</Button>} />
                  <Conversation mood={mood} />
                  <Composer />
                </OrchideaChat>
              ) : null}
            </div>
          )}
        </FloatingDock>
      </div>
    </div>
  )
}

export function OrchideaChatDemo() {
  const [mood, setMood] = React.useState<OrchideaMood>('acting')
  const [open, setOpen] = React.useState(false)
  const [notice, setNotice] = React.useState(false)
  const [freePlan, setFreePlan] = React.useState(false)
  return (
    <div className="dark" style={{ display: 'flex', flexDirection: 'column', gap: 16, color: 'var(--color-foreground)' }}>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
        {MOODS.map((m) => (
          <Button key={m} size="sm" variant={m === mood ? 'default' : 'outline'} onClick={() => setMood(m)}>
            {m}
          </Button>
        ))}
        <Button size="sm" variant={notice ? 'default' : 'outline'} onClick={() => setNotice(!notice)}>
          first-use notice
        </Button>
        <Button size="sm" variant={freePlan ? 'default' : 'outline'} onClick={() => setFreePlan(!freePlan)}>
          Bloom invitation
        </Button>
      </div>
      <div style={{ display: 'flex', gap: 24, alignItems: 'stretch' }}>
        <div style={{ width: 360, height: 620, background: 'var(--color-background)' }}>
          <OrchideaChat layout="panel" aria-label="Orchidea">
            <OrchideaChatHeader
              figure={<Orchidea mood={mood} size={56} place="orbiter" />}
              name="Orchidea"
              showName={false}
              status={mood}
              trailing={<Button variant="ghost" size="icon" aria-label="Close">✕</Button>}
            />
            {freePlan ? (
              <OrchideaChatFeed><UpsellCard title="Orchidea comes with Bloom" href="#plans" linkLabel="See plans" /></OrchideaChatFeed>
            ) : notice ? (
              <OrchideaChatFeed>
                <OrchideaChatNotice
                  title="Change this Orbiter by asking"
                  checkLabel="I'm 18 or older"
                  acceptLabel="Start"
                  onAccept={() => setNotice(false)}
                >
                  <p>Say what you want and Orchidea makes the change, step by step. Every request undoes in one step.</p>
                  <p>Your request and this Orbiter's settings go to an AI provider to answer it. <a href="#">Privacy</a></p>
                </OrchideaChatNotice>
              </OrchideaChatFeed>
            ) : (
              <Conversation mood={mood} />
            )}
            {freePlan ? null : <Composer />}
          </OrchideaChat>
        </div>
        <div style={{ position: 'relative', flex: 1, minWidth: 420, height: 620, border: '1px solid #333', background: '#050505', transform: 'translateZ(0)' }}>
          <FloatingDock storageKey="playground.orchidea-chat.corner">
            {() => (
              <>
                <button
                  type="button"
                  data-floating-dock-handle
                  aria-label="Ask Orchidea"
                  title="Ask Orchidea"
                  onClick={() => setOpen(!open)}
                  style={{ background: 'none', border: 0, padding: 0, color: 'var(--color-foreground)' }}
                >
                  <Orchidea mood={open ? mood : 'idle'} size={48} />
                </button>
                {open ? (
                  <OrchideaChat layout="window" aria-label="Orchidea" style={{ marginTop: 40 }}>
                    <OrchideaChatHeader figure={<Orchidea mood={mood} size={64} />} name="Orchidea"
              showName={false} status={mood} trailing={<Button variant="ghost" size="icon" aria-label="Minimise" onClick={() => setOpen(false)}>—</Button>} />
                    <Conversation mood={mood} />
                    {freePlan ? null : <Composer />}
                  </OrchideaChat>
                ) : null}
              </>
            )}
          </FloatingDock>
        </div>
      </div>
      <HomeDemo mood={mood} />
    </div>
  )
}
