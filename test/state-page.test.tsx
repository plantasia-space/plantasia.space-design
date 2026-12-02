import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { StatePage } from '../src/react/state-page'

describe('StatePage', () => {
  it('shows the icon, title, description, actions and footer it is given', () => {
    const { container } = render(
      <StatePage
        icon={<svg data-testid="icon" />}
        title="Orbiter Not Found"
        description="The orbiter you're looking for doesn't exist or you don't have permission to edit it."
        actions={<button type="button">Go Back</button>}
        footer="Orbiter ID: o1"
      />,
    )
    expect(screen.getByRole('heading', { name: 'Orbiter Not Found' })).toBeTruthy()
    expect(screen.getByText(/doesn't exist/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Go Back' })).toBeTruthy()
    expect(screen.getByText('Orbiter ID: o1')).toBeTruthy()
    expect(container.querySelector('[data-slot="state-page-icon"] [data-testid="icon"]')).toBeTruthy()
  })

  it('leaves out the parts it is not given', () => {
    const { container } = render(<StatePage title="Something went wrong" />)
    expect(container.querySelector('[data-slot="state-page-icon"]')).toBeNull()
    expect(container.querySelector('[data-slot="state-page-actions"]')).toBeNull()
    expect(container.querySelector('p')).toBeNull()
  })
})
