/**
 * The Toaster's variant backgrounds.
 *
 * The toaster flattens every variant to the page ground so a toast reads as one calm surface. It
 * does that with an inline style on the list, which outranks the stylesheet rules rich colours are
 * carried by — so the two settings cannot both be expressed the same way, and asking for rich
 * colours could only ever have produced the neutral toast. What is asserted here is that opting in
 * now reaches the toast, and that not opting in is unchanged.
 *
 * The list only exists once something is actually showing, so every case raises a real toast.
 */
import * as React from 'react'
import { afterEach, beforeAll, describe, expect, it } from 'vitest'
import { act, render } from '@testing-library/react'
import { Toaster, toast } from '../src/react/sonner'

// sonner asks the browser whether the viewer prefers reduced motion. jsdom has no media queries at
// all, so without this the toaster throws on mount and nothing below is about colour any more.
beforeAll(() => {
  if (typeof window.matchMedia === 'function') return
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  })) as typeof window.matchMedia
})

afterEach(() => {
  toast.dismiss()
})

const VARIANT_BG = ['--success-bg', '--info-bg', '--warning-bg', '--error-bg']
const VARIANT_BORDER = ['--success-border', '--info-border', '--warning-border', '--error-border']

const list = () => document.querySelector('ol[data-sonner-toaster]') as HTMLElement
const firstToast = () => document.querySelector('li[data-sonner-toast]') as HTMLElement

/** Raise a success toast and let sonner mount it, so the list carrying the vars exists. */
async function showToast(richColors?: boolean) {
  render(<Toaster richColors={richColors} />)
  await act(async () => {
    toast.success('a toast')
    await new Promise((resolve) => setTimeout(resolve, 50))
  })
}

describe('the neutral toaster', () => {
  it('flattens every variant background to the page ground', async () => {
    await showToast()
    for (const name of VARIANT_BG) {
      expect(list().style.getPropertyValue(name)).toBe('var(--background)')
    }
  })

  it('leaves the toast without rich colours', async () => {
    await showToast()
    expect(firstToast().dataset.richColors).not.toBe('true')
  })
})

describe('rich colours', () => {
  it('lets the variant backgrounds through instead of pinning them to the ground', async () => {
    await showToast(true)
    for (const name of VARIANT_BG) {
      expect(list().style.getPropertyValue(name)).toBe('')
    }
  })

  it('reaches the toast, so the rules those backgrounds belong to apply to it', async () => {
    await showToast(true)
    expect(firstToast().dataset.richColors).toBe('true')
    expect(firstToast().dataset.type).toBe('success')
  })

  it('keeps every variant borderless — that is a separate decision, not part of the colour', async () => {
    await showToast(true)
    for (const name of VARIANT_BORDER) {
      expect(list().style.getPropertyValue(name)).toBe('transparent')
    }
    expect(list().style.getPropertyValue('--normal-border')).toBe('transparent')
  })

  it('leaves the plain surface alone — only the variants were ever in question', async () => {
    await showToast(true)
    expect(list().style.getPropertyValue('--normal-bg')).toBe('var(--background)')
    expect(list().style.getPropertyValue('--normal-text')).toBe('var(--popover-foreground)')
  })
})
