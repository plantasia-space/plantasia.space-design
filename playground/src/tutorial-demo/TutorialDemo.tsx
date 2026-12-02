/**
 * TutorialRunner demo: a small studio with three things to point at, each breathing with the
 * attention cue in turn. "Add effect" and moving the axis pad are "Your turn" steps that go on by
 * themselves. Narrow the window below 640px to see the bottom sheet. The log shows what the app would
 * save.
 */
import * as React from 'react'
import {
  Button,
  Switch,
  TutorialRunner,
  emitTutorialEvent,
  type Tutorial,
  type TutorialRunnerLabels,
} from '../../../src/react'

const LABELS: Record<'en' | 'es', TutorialRunnerLabels> = {
  en: { next: 'Next', back: 'Back', finish: 'Done', skip: 'Skip tutorial', close: 'Close', yourTurn: 'Your turn' },
  es: { next: 'Siguiente', back: 'Atrás', finish: 'Listo', skip: 'Saltar tutorial', close: 'Cerrar', yourTurn: 'Tu turno' },
}

export function TutorialDemo() {
  const [running, setRunning] = React.useState(false)
  const [resumeAt, setResumeAt] = React.useState(1)
  const [lang, setLang] = React.useState<'en' | 'es'>('en')
  const [canRelease, setCanRelease] = React.useState(true)
  const [effects, setEffects] = React.useState<string[]>([])
  const [axis, setAxis] = React.useState({ x: 0.5, y: 0.5 })
  const [log, setLog] = React.useState<string[]>([])
  const note = (line: string) => setLog((l) => [line, ...l].slice(0, 8))

  const es = lang === 'es'
  const tutorial: Tutorial = {
    id: 'firstOrbiter',
    title: es ? 'Tu primer Orbiter' : 'Your first Orbiter',
    steps: [
      {
        id: 'welcome',
        title: es ? 'Construyamos un Orbiter' : "Let's build an Orbiter",
        body: es ? 'Cuatro pasos, sobre el estudio real.' : 'Four steps, on the real studio.',
      },
      {
        id: 'add-effect',
        target: 'add-effect',
        title: es ? 'Añade un efecto' : 'Add an effect',
        body: es ? 'Pulsa Añadir efecto.' : 'Tap Add effect.',
        waitFor: 'effectAdded',
      },
      {
        id: 'axis',
        target: 'axis-pad',
        side: 'left',
        title: es ? 'Asígnalo a un eje' : 'Map it to an axis',
        body: es ? 'Mueve el punto en el eje. El efecto lo sigue.' : 'Move the point on the axis. The effect follows it.',
        waitFor: 'axisMoved',
      },
      {
        id: 'release',
        target: 'release',
        hidden: !canRelease,
        title: es ? 'Publícalo' : 'Release it',
        body: es ? 'Cuando suene bien, publícalo desde aquí.' : 'When it sounds right, release it from here.',
        extra: (
          <span style={{ display: 'flex', gap: '1rem' }}>
            <a href="#" className="underline underline-offset-4">{es ? 'Leer la guía' : 'Read the guide'}</a>
          </span>
        ),
      },
    ],
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
        <Button onClick={() => { setResumeAt(1); setRunning(true) }} disabled={running}>Start</Button>
        <Button variant="outline" onClick={() => { setResumeAt(3); setRunning(true) }} disabled={running}>Resume at step 3</Button>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Switch checked={es} onCheckedChange={(on) => setLang(on ? 'es' : 'en')} /> Español
        </label>
        <label style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <Switch checked={canRelease} onCheckedChange={setCanRelease} disabled={running} /> Plan can release
        </label>
      </div>

      <div style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '1rem', display: 'grid', gap: '1rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <strong>Orbiter Studio</strong>
          <Button size="sm" data-tutorial="release">+ Release</Button>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 160px', gap: '1rem', alignItems: 'start' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ padding: '0.5rem 0.75rem', background: 'var(--muted)', borderRadius: 6 }}>Audio player</span>
            {effects.map((e, i) => (
              <span key={i} style={{ padding: '0.5rem 0.75rem', background: 'var(--muted)', borderRadius: 6 }}>{e}</span>
            ))}
            <Button
              variant="outline"
              size="sm"
              data-tutorial="add-effect"
              onClick={() => { setEffects((fx) => [...fx, 'Reverb']); emitTutorialEvent('effectAdded') }}
            >
              + Add effect
            </Button>
          </div>
          <div
            data-tutorial="axis-pad"
            onPointerMove={(e) => {
              if (e.buttons !== 1) return
              const r = e.currentTarget.getBoundingClientRect()
              setAxis({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height })
              emitTutorialEvent('axisMoved')
            }}
            style={{ position: 'relative', height: 160, border: '1px dashed var(--border)', touchAction: 'none', cursor: 'crosshair' }}
          >
            <span style={{ position: 'absolute', left: `${axis.x * 100}%`, top: `${axis.y * 100}%`, width: 10, height: 10, marginLeft: -5, marginTop: -5, borderRadius: 99, background: 'var(--foreground)' }} />
            <span style={{ position: 'absolute', bottom: 4, width: '100%', textAlign: 'center', fontSize: 11, opacity: 0.6 }}>X · Y axis</span>
          </div>
        </div>
      </div>

      <pre style={{ fontSize: 11, opacity: 0.7, margin: 0 }}>{log.join('\n') || 'Saved by the app: nothing yet'}</pre>

      {running && (
        <TutorialRunner
          tutorial={tutorial}
          initialStep={resumeAt}
          labels={LABELS[lang]}
          onStep={(step) => note(`step ${step}`)}
          onFinish={(step) => { note(`finished at ${step}`); setRunning(false) }}
          onSkip={(step) => { note(`skipped at ${step}`); setRunning(false) }}
          onClose={(step) => { note(`closed at ${step} (resume later)`); setRunning(false) }}
        />
      )}
    </div>
  )
}
