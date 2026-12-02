/**
 * StepNav demo: the four-step studio header at full width and compact (the phone header), with a
 * blocked Release that explains itself until the piece has a name.
 */
import * as React from 'react'
import { Hexagon, PanelBottomClose, PanelBottomOpen, Palette, Send, SlidersHorizontal } from 'lucide-react'
import { Button, Input, StepNav, type StepNavStep } from '../../../src/react'

type StepId = 'identity' | 'instrument' | 'visual' | 'release'

export function StepNavDemo() {
  const [step, setStep] = React.useState<StepId>('instrument')
  const [name, setName] = React.useState('')
  const [note, setNote] = React.useState('')
  const [dockOpen, setDockOpen] = React.useState(true)

  const steps: StepNavStep<StepId>[] = [
    { value: 'identity', label: 'Identity', icon: <Hexagon />, description: 'Cover, name, audio, world' },
    { value: 'instrument', label: 'Instrument', icon: <SlidersHorizontal />, description: 'Modules and macros' },
    { value: 'visual', label: 'Visual', icon: <Palette />, description: 'Panel look, per body' },
    {
      value: 'release',
      label: 'Release',
      icon: <Send />,
      description: 'Collaborators and access',
      blockedReason: name.trim() ? undefined : 'Give it a name in Identity before releasing',
    },
  ]
  const onBlockedSelect = (value: StepId) => setNote(`${value} is blocked — name it first`)

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', alignItems: 'flex-start' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {/* A header panel toggle: on = accent glyph, no fill. */}
        <Button
          variant="ghostToggle"
          size="icon"
          aria-label="Toggle dock"
          aria-pressed={dockOpen}
          onClick={() => setDockOpen((open) => !open)}
        >
          {dockOpen ? <PanelBottomClose /> : <PanelBottomOpen />}
        </Button>
        <StepNav aria-label="Studio steps" steps={steps} value={step} onValueChange={setStep} onBlockedSelect={onBlockedSelect} />
      </div>
      <StepNav aria-label="Studio steps (compact)" compact steps={steps} value={step} onValueChange={setStep} onBlockedSelect={onBlockedSelect} />
      {/* The narrow header: one button naming the step, the steps in its menu. */}
      <StepNav aria-label="Studio steps (collapsed)" collapsed steps={steps} value={step} onValueChange={setStep} onBlockedSelect={onBlockedSelect} />
      <StepNav
        aria-label="Studio steps (one disabled)"
        steps={steps.map((s) => (s.value === 'identity' ? { ...s, disabled: true } : s))}
        value={step}
        onValueChange={setStep}
      />
      <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', fontSize: '0.8125rem' }}>
        <Input placeholder="Name (unblocks Release)" value={name} onChange={(e) => setName(e.target.value)} style={{ width: 220 }} />
        <span>step: {step}</span>
        {note && <span style={{ opacity: 0.6 }}>{note}</span>}
      </div>
    </div>
  )
}
