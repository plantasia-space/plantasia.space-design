import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { ReadinessChecklist } from '../src/react/readiness-checklist'

describe('ReadinessChecklist', () => {
  it('counts the required checks done and opens while one is missing', () => {
    render(
      <ReadinessChecklist
        title="Release readiness"
        items={[
          { key: 'name', label: 'Name', status: 'complete' },
          { key: 'cover', label: 'Cover', status: 'incomplete' },
          { key: 'later', label: 'Later', status: 'incomplete', required: false },
        ]}
        notes={[{ key: 'cover', text: 'Add a cover.', items: ['Square', 'At least 840 px'], footnote: 'Or upload one later.' }]}
        action={<button type="button">Fix it</button>}
      />,
    )
    expect(screen.getByText('1/2 Complete')).toBeTruthy()
    expect([...document.querySelectorAll('[data-status]')].map((i) => i.getAttribute('data-status'))).toEqual(['complete', 'incomplete', 'incomplete'])
    expect(screen.getByText('Add a cover.')).toBeTruthy()
    expect(screen.getByText('At least 840 px').tagName).toBe('LI')
    expect(screen.getByText('Or upload one later.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Fix it' })).toBeTruthy()
  })

  it('folds away once all is done', () => {
    render(<ReadinessChecklist title="Ready" items={[{ key: 'a', label: 'A', status: 'complete' }]} />)
    expect(screen.getByText('1/1 Complete')).toBeTruthy()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
  it('stays open while there is a note, even with every check done', () => {
    render(<ReadinessChecklist title="Ready" items={[{ key: 'a', label: 'A', status: 'complete' }]} notes={[{ key: 'w', text: 'Released without: Moon' }]} />)
    expect(screen.getByText('Released without: Moon')).toBeTruthy()
  })
  it('lists one row per check with its whole name in the list layout', () => {
    render(<ReadinessChecklist title="Ready" layout="list" items={[{ key: 'a', label: 'A long name of a check', status: 'incomplete' }]} />)
    expect(screen.getByRole('list').getAttribute('data-layout')).toBe('list')
    expect(screen.getByText('A long name of a check').className).not.toContain('truncate')
  })
})
