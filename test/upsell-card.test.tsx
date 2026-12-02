import * as React from 'react'
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { UpsellCard } from '../src/react/upsell-card'

describe('UpsellCard', () => {
  it('uses the host title and navigation destination', () => {
    const { container } = render(<UpsellCard title="Orchidea comes with Bloom" href="/pricing" linkLabel="See plans">More help</UpsellCard>)
    expect(screen.getByText('Orchidea comes with Bloom')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'See plans' }).getAttribute('href')).toBe('/pricing')
    expect(container.querySelector('[data-slot="upsell-card"]')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })
})
