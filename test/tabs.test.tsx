/**
 * Tabs — the vertical look: the same Radix semantics, every part marked vertical.
 */
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '../src/react/tabs'

function renderTabs(props: Partial<React.ComponentProps<typeof Tabs>> = {}) {
  return render(
    <Tabs defaultValue="a" {...props}>
      <TabsList>
        <TabsTrigger value="a">A</TabsTrigger>
        <TabsTrigger value="b">B</TabsTrigger>
      </TabsList>
      <TabsContent value="a">first</TabsContent>
      <TabsContent value="b">second</TabsContent>
    </Tabs>
  )
}

afterEach(cleanup)

describe('Tabs', () => {
  it('stays horizontal by default', () => {
    renderTabs()
    expect(screen.getByRole('tablist').getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('stands vertical, every part marked so the look follows', () => {
    const { container } = renderTabs({ orientation: 'vertical' })
    expect(screen.getByRole('tablist').getAttribute('aria-orientation')).toBe('vertical')
    for (const slot of ['tabs', 'tabs-list', 'tabs-trigger', 'tabs-content']) {
      const el = container.querySelector(`[data-slot="${slot}"]`)
      expect(el?.getAttribute('data-orientation')).toBe('vertical')
    }
  })


  it('stands vertical in the segmented look too, each item at least touch-tall', () => {
    const { container } = renderTabs({ orientation: 'vertical', variant: 'segmented' })
    const list = container.querySelector('[data-slot="tabs-list"]')
    expect(list?.getAttribute('aria-orientation')).toBe('vertical')
    expect(list?.className).toContain('data-[orientation=vertical]:flex-col')
    for (const tab of screen.getAllByRole('tab')) {
      expect(tab.className).toContain('data-[orientation=vertical]:min-h-11')
    }
  })
})
