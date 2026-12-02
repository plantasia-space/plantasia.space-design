/**
 * VisualEntityPicker — the shared "pick one entity" grid.
 *
 * The behaviour under test is the one that made entities unreachable:
 * `previewCount` is a FOLD, not a limit. The create-clip picker showed 8 of the
 * 11 worlds a user could publish to, and the only way to reach the other 3 was
 * to guess a search term that matched them. Whatever `search` returns must stay
 * reachable — for the idle suggestion list and for typed results alike.
 */
import * as React from 'react'
import { describe, expect, it } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { VisualEntityPicker } from '../src/react/visual-entity-picker'

type Row = { id: string; title: string }

const rows = (prefix: string, count: number): Row[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `${prefix}-${index}`,
    title: `${prefix} ${index}`,
  }))

const SUGGESTED = rows('suggested', 11)
const RESULTS = rows('result', 20)

function renderPicker(previewCount = 8) {
  return render(
    <VisualEntityPicker<Row>
      // Called with '' on mount (suggestions) and again, debounced, per keystroke.
      search={async (q) => ({
        suggested: SUGGESTED,
        results: q.trim() ? RESULTS : [],
      })}
      previewCount={previewCount}
      renderCard={(item) => <div data-testid="card">{item.title}</div>}
      onSelect={() => {}}
      // No cacheKey: every test gets a cold picker rather than another's rows.
      labels={{ searchPlaceholder: 'Search...', showMore: (n) => `Show ${n} more` }}
      autoFocusSearch={false}
    />
  )
}

const typeQuery = (value: string) =>
  fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value } })

describe('VisualEntityPicker result coverage', () => {
  it('folds the idle list at previewCount but keeps the rest reachable', async () => {
    renderPicker()
    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(8))

    // The 3 beyond the fold are offered, not dropped.
    const showMore = screen.getByRole('button', { name: 'Show 3 more' })
    fireEvent.click(showMore)

    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(SUGGESTED.length))
    expect(screen.getByText('suggested 10')).toBeTruthy()
  })

  it('keeps every search result reachable too', async () => {
    renderPicker()
    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(8))

    typeQuery('result')
    await waitFor(() => expect(screen.getByText('result 0')).toBeTruthy(), { timeout: 3000 })
    expect(screen.getAllByTestId('card')).toHaveLength(8)

    fireEvent.click(screen.getByRole('button', { name: 'Show 12 more' }))
    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(RESULTS.length))
    // The twelfth match, previously unreachable, is on screen.
    expect(screen.getByText('result 11')).toBeTruthy()
  })

  it('re-folds when the query changes, rather than inheriting the last expansion', async () => {
    renderPicker()
    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(8))
    fireEvent.click(screen.getByRole('button', { name: 'Show 3 more' }))
    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(SUGGESTED.length))

    typeQuery('result')
    await waitFor(() => expect(screen.getByText('result 0')).toBeTruthy(), { timeout: 3000 })
    expect(screen.getAllByTestId('card')).toHaveLength(8)
  })

  it('offers no control when nothing is hidden', async () => {
    renderPicker(SUGGESTED.length)
    await waitFor(() => expect(screen.getAllByTestId('card')).toHaveLength(SUGGESTED.length))
    expect(screen.queryByRole('button', { name: /Show \d+ more/ })).toBeNull()
  })
})
