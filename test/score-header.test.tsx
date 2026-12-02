/**
 * ScoreHeader's control row — the part a host composes.
 *
 * What matters here is ORDER and OWNERSHIP: the host's own controls sit between the score controls
 * and chat, and chat keeps the trailing corner whatever the host passes. jsdom does no layout, so
 * nothing asserts geometry; the bar picks its layout from its own measured width, which is zero here
 * unless a test says otherwise, and zero means the wide bar.
 */
import * as React from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render } from '@testing-library/react'
import { ScoreHeader, ScoreHeaderControl, type ScoreHeaderAction, type ScoreHeaderProps } from '../src/react/score-header'

const labels: ScoreHeaderProps['labels'] = {
  progress: 'Progress',
  hold: 'Hold',
  release: 'Release',
  free: 'Free',
  freeOn: 'On',
  freeOff: 'Off',
  chat: 'Chat',
  more: 'More',
  next: 'Next',
}

const sections = [
  { id: 'a', name: 'One', durationMs: 60_000, players: [] },
  { id: 'b', name: 'Two', durationMs: 60_000, players: [] },
]

function bar(over: Partial<ScoreHeaderProps> = {}) {
  const result = render(
    <ScoreHeader
      sections={sections}
      positionMs={0}
      running
      free={false}
      canControl
      labels={labels}
      onTogglePaused={() => {}}
      onToggleFree={() => {}}
      onOpenChat={() => {}}
      {...over}
    />
  )
  return result
}

/** Every control in the row, in document order, by the name a screen reader would read. */
const controlNames = () =>
  [...document.querySelectorAll('button[aria-label]')].map((el) => el.getAttribute('aria-label'))

const control = (name: string) =>
  document.querySelector(`button[aria-label="${name}"]`) as HTMLButtonElement | null

const dice: ScoreHeaderAction = { id: 'roll', label: 'Roll', icon: <svg /> }

/**
 * Force the phone layout: the bar reads its own width, and jsdom reports zero for everything, so a
 * test that wants the folded layout has to supply both the measurement and the observer that the
 * hook bails out without.
 */
function measureAt(width: number) {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    }
  )
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width,
    height: 40,
    top: 0,
    left: 0,
    right: width,
    bottom: 40,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  } as DOMRect)
}

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('the control row', () => {
  it('puts the host actions between the score controls and chat', () => {
    bar({ actions: [dice] })
    expect(controlNames()).toEqual(['Hold', 'Free', 'Roll', 'Chat'])
  })

  it('leaves chat in the trailing corner however many actions are passed', () => {
    bar({
      actions: [dice, { id: 'x', label: 'Extra', icon: <svg /> }],
    })
    expect(controlNames().at(-1)).toBe('Chat')
  })

  it('renders the bar unchanged when no actions are passed', () => {
    bar()
    expect(controlNames()).toEqual(['Hold', 'Free', 'Chat'])
  })

  it('keeps the host actions in the order given', () => {
    bar({
      actions: [
        { id: 'b', label: 'Second', icon: <svg /> },
        { id: 'a', label: 'First', icon: <svg /> },
      ],
    })
    expect(controlNames()).toEqual(['Hold', 'Free', 'Second', 'First', 'Chat'])
  })

  it('leaves a hidden action out entirely rather than dimming it', () => {
    bar({ actions: [{ ...dice, hidden: true }] })
    expect(control('Roll')).toBeNull()
    expect(controlNames()).toEqual(['Hold', 'Free', 'Chat'])
  })

  it('calls the action back on press', () => {
    const onClick = vi.fn()
    bar({ actions: [{ ...dice, onClick }] })
    fireEvent.click(control('Roll')!)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('carries pressed and disabled through to the control', () => {
    bar({ actions: [{ ...dice, pressed: true, disabled: true }] })
    expect(control('Roll')!.getAttribute('aria-pressed')).toBe('true')
    expect(control('Roll')!.disabled).toBe(true)
  })

  it('leaves a non-toggle action out of the pressed state entirely', () => {
    bar({ actions: [dice] })
    expect(control('Roll')!.hasAttribute('aria-pressed')).toBe(false)
  })

  /**
   * The ghost button's pressed treatment is a solid foreground fill with background-coloured
   * content. The bar cancels BOTH halves: with the fill gone, the text half alone would paint a
   * background-coloured glyph onto a background-coloured bar — a pressed toggle that is not dim but
   * absent. Class-level rather than visual, because jsdom does no cascade; what is guarded is that
   * neither cancel is dropped by the class merge.
   */
  it('cancels the pressed fill and the pressed text colour together', () => {
    bar({ actions: [{ ...dice, pressed: true }] })
    const cls = control('Roll')!.className
    expect(cls).toContain('aria-pressed:bg-transparent')
    expect(cls).toContain('aria-pressed:text-inherit')
    expect(cls).not.toContain('aria-pressed:text-[color:var(--color-background)]')
  })

  it('lets an action colour its glyph', () => {
    bar({ actions: [{ ...dice, glyph: '[&_svg]:text-[var(--ps-entity-orbiter)]' }] })
    expect(control('Roll')!.className).toContain('[&_svg]:text-[var(--ps-entity-orbiter)]')
  })
})

describe('tooltips', () => {
  it('gives every control its label as a hover tooltip', () => {
    bar({ actions: [dice] })
    expect(control('Chat')!.title).toBe('Chat')
    expect(control('Hold')!.title).toBe('Hold')
    expect(control('Roll')!.title).toBe('Roll')
  })

  it('lets an action say something other than its accessible name', () => {
    bar({ actions: [{ ...dice, tooltip: 'Deal the room a new hand' }] })
    expect(control('Roll')!.title).toBe('Deal the room a new hand')
  })

  it('takes the tooltip away on an empty string, keeping the accessible name', () => {
    bar({ actions: [{ ...dice, tooltip: '' }] })
    expect(control('Roll')!.title).toBe('')
    expect(control('Roll')).toBeTruthy()
  })
})

describe('the folded phone layout', () => {
  it('puts the host actions before chat there too', () => {
    measureAt(400)
    bar({ actions: [dice] })
    // Free lives in the folded list on a phone, so the row is hold, the host's controls, chat, more.
    expect(controlNames()).toEqual(['Hold', 'Roll', 'Chat', 'More'])
  })

  /**
   * The controls carry a native tooltip now, and one of them IS somebody else's trigger. A prop the
   * primitive swallows instead of forwarding is exactly how that wiring breaks, and it breaks
   * silently — the button still renders, it just stops opening anything.
   */
  it('still opens the section list from the control that is a trigger', () => {
    measureAt(400)
    const opened: boolean[] = []
    bar({ actions: [dice], onMoreOpenChange: (open) => opened.push(open) })
    expect(control('More')!.title).toBe('More')
    fireEvent.click(control('More')!)
    expect(opened).toContain(true)
    expect(document.querySelector('[data-slot="popover-content"]')).toBeTruthy()
  })
})

describe('the title', () => {
  const title = { name: 'mixed stage' }

  it('is the whole bar when there is no score', () => {
    render(<ScoreHeader title={title} />)
    const header = document.querySelector('[data-slot="score-header"]')!
    expect(header.getAttribute('data-layout')).toBe('title')
    expect(header.textContent).toBe('mixed stage')
    expect(controlNames()).toEqual([])
  })

  it('is plain text when the host gives it no menu', () => {
    render(<ScoreHeader title={title} />)
    expect(document.querySelector('[data-slot="score-header-title"]')!.tagName).toBe('SPAN')
  })

  it('opens the host menu when it has one', () => {
    render(<ScoreHeader title={{ ...title, menu: <div role="menuitem">Leave collection</div> }} />)
    const trigger = document.querySelector('[data-slot="score-header-title"]') as HTMLButtonElement
    expect(trigger.tagName).toBe('BUTTON')
    // Radix opens a dropdown on pointer down, not on click.
    fireEvent.pointerDown(trigger, { button: 0, ctrlKey: false, pointerType: 'mouse' })
    expect(document.body.textContent).toContain('Leave collection')
  })

  it('leads the scored bar, ahead of the section, on a phone', () => {
    measureAt(390)
    bar({ title })
    const header = document.querySelector('[data-slot="score-header"]')!
    expect(header.getAttribute('data-layout')).toBe('phone')
    expect(header.firstElementChild!.getAttribute('data-slot')).toBe('score-header-title')
    expect(header.textContent).toContain('One')
  })

  it('leads the wide bar too, without taking any of the score controls with it', () => {
    bar({ title })
    const header = document.querySelector('[data-slot="score-header"]')!
    expect(header.firstElementChild!.getAttribute('data-slot')).toBe('score-header-title')
    expect(controlNames()).toEqual(['Hold', 'Free', 'Chat'])
  })

  it('may shrink when it stands alone, so a long name truncates instead of spilling off the bar', () => {
    render(<ScoreHeader title={{ ...title, menu: <div /> }} />)
    const classes = document.querySelector('[data-slot="score-header-title"]')!.className.split(/\s+/)
    expect(classes).toContain('shrink')
    expect(classes).not.toContain('shrink-0')
    expect(classes).toContain('max-w-full')
  })

  it('stays mounted when a score starts, so an open menu on it is not closed underneath', () => {
    const withMenu = { ...title, menu: <div /> }
    const { rerender } = render(<ScoreHeader title={withMenu} />)
    const before = document.querySelector('[data-slot="score-header-title"]')
    rerender(
      <ScoreHeader
        title={withMenu}
        sections={sections}
        positionMs={0}
        running
        free={false}
        labels={labels}
      />
    )
    expect(document.querySelector('[data-slot="score-header"]')!.getAttribute('data-layout')).toBe('bar')
    expect(document.querySelector('[data-slot="score-header-title"]')).toBe(before)
  })

  it('still renders an empty score as a score, not as a title bar', () => {
    bar({ sections: [] })
    expect(document.querySelector('[data-slot="score-header"]')!.getAttribute('data-layout')).toBe('bar')
  })
})

describe('trailing controls', () => {
  const meter = <ScoreHeaderControl label="Load"><svg /></ScoreHeaderControl>

  it('sit after the title when there is no score, with the title between two equal sides', () => {
    render(<ScoreHeader title={{ name: 'mixed stage' }} trailing={meter} />)
    const header = document.querySelector('[data-slot="score-header"]')!
    expect(header.getAttribute('data-layout')).toBe('title')
    expect(header.className).toContain('grid-cols-[1fr_minmax(0,max-content)_1fr]')
    const cells = [...header.children]
    expect(cells.map((cell) => cell.getAttribute('data-slot'))).toEqual(['score-header-title', 'score-header-trailing'])
    expect(cells[0].className).not.toContain('col-start')
    expect(header.className).toContain('[&>[data-slot=score-header-title]]:col-start-2')
    expect(controlNames()).toEqual(['Load'])
  })

  it('leave the title bar as it was when there are none', () => {
    render(<ScoreHeader title={{ name: 'mixed stage' }} />)
    const header = document.querySelector('[data-slot="score-header"]')!
    expect(header.className).toContain('justify-center')
    expect(header.children).toHaveLength(1)
  })

  it('follow the actions in the wide bar, and chat keeps the corner', () => {
    bar({ actions: [dice], trailing: meter })
    const names = controlNames()
    expect(names.slice(-3)).toEqual(['Roll', 'Load', 'Chat'])
  })

  it('follow the actions on a phone too', () => {
    measureAt(400)
    bar({ actions: [dice], trailing: meter })
    const names = controlNames()
    expect(names.indexOf('Load')).toBe(names.indexOf('Roll') + 1)
    expect(names.indexOf('Chat')).toBe(names.indexOf('Load') + 1)
  })

  it('stay mounted when a score starts, so a popover open on one is not closed underneath', () => {
    const { rerender } = render(<ScoreHeader title={{ name: 'mixed stage' }} trailing={meter} />)
    const before = control('Load')
    rerender(<ScoreHeader title={{ name: 'mixed stage' }} sections={sections} positionMs={0} running free={false} labels={labels} trailing={meter} />)
    expect(document.querySelector('[data-slot="score-header"]')!.getAttribute('data-layout')).toBe('bar')
    expect(control('Load')).toBe(before)
  })
})
