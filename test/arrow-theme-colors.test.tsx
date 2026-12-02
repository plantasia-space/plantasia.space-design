import { afterEach, describe, expect, it } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import { resolveColors, useThemeVersion } from '../src/react/arrow/arrow-shared'

// The canvas controls share one theme watcher and resolve their colours in one pass.

afterEach(() => {
  document.documentElement.className = ''
  document.body.innerHTML = ''
})

const flush = () => act(async () => { await Promise.resolve() })

describe('the shared theme version', () => {
  it('moves for every control when the theme class on <html> changes', async () => {
    const a = renderHook(() => useThemeVersion())
    const b = renderHook(() => useThemeVersion())
    const before = a.result.current
    document.documentElement.classList.add('dark')
    await flush()
    expect(a.result.current).toBeGreaterThan(before)
    expect(b.result.current).toBe(a.result.current)
    a.unmount()
    b.unmount()
  })

  it('stops watching when the last control leaves, and watches again for the next one', async () => {
    const first = renderHook(() => useThemeVersion())
    first.unmount()
    const next = renderHook(() => useThemeVersion())
    const before = next.result.current
    document.documentElement.classList.toggle('dark')
    await flush()
    expect(next.result.current).toBeGreaterThan(before)
    next.unmount()
  })
})

describe('resolveColors', () => {
  it('reads every colour against the anchor and leaves it as it was', () => {
    const anchor = document.createElement('div')
    anchor.innerHTML = '<i></i>'
    document.body.appendChild(anchor)
    const added: number[] = []
    new MutationObserver(records => records.forEach(r => added.push(r.addedNodes.length)))
      .observe(anchor, { childList: true })
    const out = resolveColors(['rgb(1, 2, 3)', 'rgb(4, 5, 6)', 'rgb(7, 8, 9)'], anchor)
    expect(out).toEqual(['rgb(1, 2, 3)', 'rgb(4, 5, 6)', 'rgb(7, 8, 9)'])
    expect(anchor.innerHTML).toBe('<i></i>')
    return Promise.resolve().then(() => expect(added.filter(n => n > 0)).toEqual([1]))
  })
})
