import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render } from '@testing-library/react'
import { FoldRow, foldStates, pickFold, splitRoom } from '../src/react/timeline/components/fold-row'
import { SurfaceTitleRow } from '../src/react/timeline/components/surface-title'

describe('pickFold', () => {
  // Two groups: surfaces (big 300 / small 240 / folded 90) and views (big 160 / small 130 / folded 80), gap 8.
  const full = [300, 160]
  const small = [240, 130]
  const folded = [90, 80]
  it('keeps big tabs with room', () => expect(pickFold(full, small, folded, [], 500, 8)).toBe(0))
  it('goes small before folding anything', () => expect(pickFold(full, small, folded, [], 400, 8)).toBe(1))
  it('folds the last group first, the rest small', () => expect(pickFold(full, small, folded, [], 340, 8)).toBe(2))
  it('folds both when even that overflows', () => expect(pickFold(full, small, folded, [], 300, 8)).toBe(3))
  it('a pixel more room never folds more', () => {
    let last = 3
    for (let room = 200; room <= 600; room++) {
      const level = pickFold(full, small, folded, [], room, 8)
      expect(level).toBeLessThanOrEqual(last)
      last = level
    }
  })
  it('a forced group counts only its forced side', () => {
    expect(pickFold(full, small, folded, [true], 500, 8)).toBe(0)
    expect(pickFold(full, small, folded, [false], 200, 8)).toBe(3)
    expect(foldStates(2, 3, [false])).toEqual(['small', 'folded'])
  })
  it('more groups fold sooner than fewer in the same room', () => {
    expect(pickFold([300, 120, 110, 160], [240, 100, 90, 130], [90, 70, 70, 80], [], 500, 8)).toBe(4)
    expect(pickFold([120, 160], [100, 130], [70, 80], [], 500, 8)).toBe(0)
  })
})

describe('FoldRow', () => {
  it('renders every group full where nothing can be measured (jsdom) and a hidden probe of every side', () => {
    const { container } = render(
      <FoldRow slot="head" groups={[{ full: <b>Surfaces</b>, small: <s>surfaces</s>, folded: <i>Surface ▾</i>, probe: <u>probe</u> }, { full: <b>Views</b>, folded: <i>View ▾</i> }]} />,
    )
    const row = container.querySelector('[data-slot="head"]')!
    expect(row.getAttribute('data-fold')).toBe('0')
    expect([...row.querySelectorAll('[data-group]')].map((g) => [g.getAttribute('data-group'), g.textContent])).toEqual([['full', 'Surfaces'], ['full', 'Views']])
    expect([...row.querySelectorAll('[data-probe]')].map((p) => p.textContent)).toEqual(['Surfaces', 'surfaces', 'probe', 'Views', 'Views', 'View ▾'])
  })
})

describe('SurfaceTitleRow', () => {
  it('is one FoldRow group with the ladder, and the host may force the dropdown', async () => {
    const { SurfaceTitleRow } = await import('../src/react/timeline/components/surface-title')
    const options = [{ value: 'a', label: 'Piano roll' }, { value: 'b', label: 'Steps' }]
    const { container, rerender } = render(<SurfaceTitleRow slot="title" surfaces={{ options, value: 'a', onChange: () => {} }} />)
    const row = () => container.querySelector('[data-slot="title"]')!
    expect([...row().querySelectorAll('[data-group]')].map((g) => g.getAttribute('data-group'))).toEqual(['full'])
    expect(row().querySelectorAll('[data-probe]').length).toBe(3)
    rerender(<SurfaceTitleRow slot="title" surfaces={{ options, value: 'a', onChange: () => {}, tabs: false }} />)
    expect([...row().querySelectorAll('[data-group]')].map((g) => g.getAttribute('data-group'))).toEqual(['folded'])
    expect(row().querySelector('button[aria-label="Surface: Piano roll"]')).not.toBeNull()
  })
})

describe('splitRoom', () => {
  it('gives the groups the row less the two column gaps, the centre and the end', () => {
    // One group, a 100 px centre, a 30 px end: 500 − 16 − 100 − 30.
    expect(splitRoom(500, 8, 1, 100, 30)).toBe(354)
    // Two groups: the end's gap after the right side's group, and the columns' gap given back to pickFold.
    expect(splitRoom(500, 8, 2, 100, 30)).toBe(354)
    // No end: only the columns.
    expect(splitRoom(500, 8, 1, 100, null)).toBe(384)
  })
  it('never goes below 0, so a row too narrow for the centre and the end folds everything', () => {
    expect(splitRoom(200, 8, 1, 300, 30)).toBe(0)
    expect(pickFold([300], [240], [90], [], splitRoom(200, 8, 1, 300, 30), 8)).toBe(2)
  })
})

describe('FoldRow split', () => {
  it('lays the first group left, the centre in the middle and the rest with the end at the right, the centre probed once', () => {
    const { container } = render(
      <FoldRow slot="head" center={<em>World I</em>} end={<button type="button">power</button>}
        groups={[{ full: <b>Surfaces</b>, folded: <i>Surface ▾</i> }, { full: <b>Views</b>, folded: <i>View ▾</i> }]} />,
    )
    const row = container.querySelector<HTMLElement>('[data-slot="head"]')!
    expect(row.style.display).toBe('grid')
    const [left, middle, right] = Array.from(row.children) as HTMLElement[]
    expect(left.textContent).toBe('Surfaces')
    expect(middle.getAttribute('data-slot')).toBe('head-center')
    expect(middle.textContent).toBe('World I')
    expect(right.textContent).toBe('Viewspower')
    expect(right.querySelector('[data-slot="head-end"] button')).not.toBeNull()
    expect(row.querySelectorAll('[data-probe-center]')).toHaveLength(1)
  })
  it('keeps the plain row without a centre or an end', () => {
    const { container } = render(<FoldRow slot="head" groups={[{ full: <b>Surfaces</b>, folded: <i>Surface ▾</i> }]} />)
    expect(container.querySelector<HTMLElement>('[data-slot="head"]')!.style.display).toBe('flex')
    expect(container.querySelector('[data-probe-center]')).toBeNull()
  })
})

describe('SurfaceTitleRow', () => {
  it('centres the caption as words with a dot, and holds the end at the right', () => {
    const { container } = render(
      <SurfaceTitleRow slot="t" caption="World I · Clip 1" end={<button type="button">power</button>}
        surfaces={{ options: [{ value: 'a', label: 'Piano roll' }, { value: 'b', label: 'Steps' }], value: 'a', onChange: () => {} }} />,
    )
    const caption = container.querySelector('[data-slot="t-center"] [data-slot="surface-caption"]')!
    expect(caption.textContent).toBe('World I · Clip 1')
    expect(caption.closest('button')).toBeNull()
    expect(container.querySelector('[data-slot="t-end"] button')?.textContent).toBe('power')
  })
})
