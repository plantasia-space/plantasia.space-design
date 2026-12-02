import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { Button } from '../src/react/button'

describe('Button ghostToggle', () => {
  it('marks the on state by tinting the glyph, never by filling the button', () => {
    render(
      <Button variant="ghostToggle" size="icon" aria-label="Toggle panel" aria-pressed>
        <svg />
      </Button>
    )
    const cls = screen.getByRole('button', { name: 'Toggle panel' }).className
    expect(cls).toContain('aria-pressed:text-primary')
    expect(cls).not.toMatch(/aria-pressed:bg-\[color:var\(--color-foreground\)\]/)
  })
})
