import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StatusDot } from '../src/react/status-dot'

const dot = () => document.querySelector('[data-slot="status-dot"]') as HTMLElement

describe('StatusDot', () => {
  it('is decorative without a label and reflects the tone', () => {
    render(<StatusDot tone="warn" />)
    expect(dot().getAttribute('aria-hidden')).toBe('true')
    expect(dot().dataset.tone).toBe('warn')
    expect(dot().className).toContain('bg-warning')
  })

  it('becomes a named status when labelled', () => {
    render(<StatusDot tone="ok" label="All changes saved" />)
    expect(screen.getByRole('status', { name: 'All changes saved' })).toBe(dot())
  })

  it('breathes only when busy, and defaults to the neutral tone', () => {
    const { rerender } = render(<StatusDot />)
    expect(dot().dataset.tone).toBe('default')
    expect(dot().className).not.toContain('animate-pulse')
    rerender(<StatusDot tone="busy" />)
    expect(dot().className).toContain('animate-pulse')
  })
})
