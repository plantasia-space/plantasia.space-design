/**
 * Containers clamp their content, and labels of unknown length can shrink, so one long name can't
 * push the page wider than the screen. jsdom has no layout, so these pin the classes that make it so.
 */
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render } from '@testing-library/react'

import { Badge } from '../src/react/badge'
import { Button, ButtonGroup } from '../src/react/button'
import { Card, CardHeader, CardContent } from '../src/react/card'
import { Dialog, DialogContent, DialogTitle } from '../src/react/dialog'
import { Sheet, SheetContent, SheetTitle } from '../src/react/sheet'
import { ToggleGroup, ToggleGroupItem } from '../src/react/toggle-group'
import { contentFitClass } from '../src/react/content-fit'
import { FilterGroup, FilterItem } from '../src/react/filter-group'

const slot = (name: string) => document.querySelector(`[data-slot="${name}"]`) as HTMLElement
const classes = (el: Element) => el.className.split(/\s+/)

describe('container clamps', () => {
  afterEach(cleanup)

  it('Dialog content column can shrink below its content', () => {
    render(
      <Dialog open>
        <DialogContent>
          <DialogTitle>Title</DialogTitle>
        </DialogContent>
      </Dialog>,
    )
    expect(classes(slot('dialog-content'))).toContain('grid-cols-[minmax(0,1fr)]')
  })

  it('Sheet content never exceeds the screen', () => {
    render(
      <Sheet open>
        <SheetContent side="bottom">
          <SheetTitle>Title</SheetTitle>
        </SheetContent>
      </Sheet>,
    )
    expect(classes(slot('sheet-content'))).toContain('max-w-full')
  })

  it('Card shrinks inside a row, and its header column can shrink below the title', () => {
    render(
      <Card>
        <CardHeader>Header</CardHeader>
        <CardContent>Body</CardContent>
      </Card>,
    )
    expect(classes(slot('card'))).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full']))
    expect(classes(slot('card-header'))).toContain('grid-cols-[minmax(0,1fr)]')
  })

  it('ButtonGroup and ToggleGroup keep one row unless asked to wrap or scroll', () => {
    const { unmount } = render(
      <>
        <ButtonGroup>
          <Button>One</Button>
        </ButtonGroup>
        <ToggleGroup type="single">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      </>,
    )
    for (const name of ['button-group', 'toggle-group']) {
      expect(classes(slot(name))).not.toContain('flex-wrap')
      expect(classes(slot(name))).not.toContain('min-w-0')
    }
    unmount()
    render(
      <>
        <ButtonGroup fit="wrap">
          <Button>One</Button>
        </ButtonGroup>
        <ToggleGroup type="single" fit="scroll">
          <ToggleGroupItem value="a">A</ToggleGroupItem>
        </ToggleGroup>
      </>,
    )
    expect(classes(slot('button-group'))).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full', 'flex-wrap']))
    expect(classes(slot('toggle-group'))).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full', 'overflow-x-auto']))
  })

  it('Badge never exceeds its parent', () => {
    render(<Badge>Label</Badge>)
    expect(classes(slot('badge'))).toContain('max-w-full')
  })
})

describe('fit option', () => {
  afterEach(cleanup)

  it('nowrap is the default and changes nothing', () => {
    render(<Button>Save</Button>)
    const b = slot('button')
    expect(classes(b)).toContain('shrink-0')
    expect(b.querySelector('[data-slot="fit-label"]')).toBeNull()
  })

  it('truncate lets a Button shrink and puts its text in an ellipsis span', () => {
    render(<Button fit="truncate">A very long name somebody typed</Button>)
    const b = slot('button')
    expect(classes(b)).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full', 'shrink']))
    expect(classes(b)).not.toContain('shrink-0')
    const label = b.querySelector('[data-slot="fit-label"]') as HTMLElement
    expect(label.textContent).toBe('A very long name somebody typed')
    expect(classes(label)).toContain('truncate')
  })

  it('wrap lets a Button grow taller but keeps its one-line height as a minimum', () => {
    render(<Button fit="wrap" size="sm">Two lines maybe</Button>)
    const c = classes(slot('button'))
    expect(c).toEqual(expect.arrayContaining(['whitespace-normal', 'h-auto', 'min-h-8']))
    expect(c).not.toContain('h-8')
  })

  it('truncate works on Badge and ToggleGroupItem', () => {
    render(
      <>
        <Badge fit="truncate">Long badge text</Badge>
        <ToggleGroup type="single">
          <ToggleGroupItem value="a" fit="truncate">Long chip text</ToggleGroupItem>
        </ToggleGroup>
      </>,
    )
    expect(slot('badge').querySelector('[data-slot="fit-label"]')).not.toBeNull()
    expect(slot('toggle-group-item').querySelector('[data-slot="fit-label"]')).not.toBeNull()
  })

  it('truncate keeps consecutive text as one label and drops whitespace after an icon', () => {
    const name = 'Somebody'
    render(
      <Button fit="truncate">
        <svg data-testid="icon" /> Delete {name}
      </Button>,
    )
    const labels = slot('button').querySelectorAll('[data-slot="fit-label"]')
    expect(labels).toHaveLength(1)
    expect(labels[0].textContent).toBe(' Delete Somebody')
  })

  it('a group with fit="shrink" can get narrower than its labels without wrapping', () => {
    render(
      <ToggleGroup type="single" fit="shrink">
        <ToggleGroupItem value="a" fit="truncate">Long chip text</ToggleGroupItem>
      </ToggleGroup>,
    )
    const c = classes(slot('toggle-group'))
    expect(c).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full']))
    expect(c).not.toContain('flex-wrap')
  })

  it('FilterGroup wraps by default but stays on one row with fit="scroll"', () => {
    const { unmount } = render(
      <FilterGroup>
        <FilterItem value="a">A</FilterItem>
      </FilterGroup>,
    )
    expect(classes(slot('filter-group'))).toContain('flex-wrap')
    unmount()
    render(
      <FilterGroup fit="scroll">
        <FilterItem value="a">A</FilterItem>
      </FilterGroup>,
    )
    const c = classes(slot('filter-group'))
    expect(c).not.toContain('flex-wrap')
    expect(c).toEqual(expect.arrayContaining(['flex-nowrap', 'overflow-x-auto']))
  })

  it('contentFitClass leaves height alone when no size is given', () => {
    expect(contentFitClass('wrap')).not.toContain('h-auto')
    expect(contentFitClass('nowrap')).toBe('')
  })
})
