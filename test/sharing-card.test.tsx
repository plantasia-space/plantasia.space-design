import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { SharingCard, sharingRoleOf, withSharingRole, type SharingRoster } from '../src/react/sharing-card'

const roster = (over: Partial<SharingRoster> = {}): SharingRoster => ({ editors: [], publishers: [], viewers: [], ...over })

describe('sharing roster', () => {
  it('gives a person one role, moving them out of any other', () => {
    const start = roster({ viewers: ['b', 'a'] })
    const next = withSharingRole(start, 'a', 'editor')
    expect(next).toEqual({ editors: ['a'], publishers: [], viewers: ['b'] })
    expect(sharingRoleOf(next, 'a')).toBe('editor')
    expect(start.viewers).toEqual(['b', 'a'])
  })

  it('takes a person off with a null role, and sorts and de-duplicates the lists', () => {
    const next = withSharingRole(roster({ publishers: ['z', 'x', 'x'] }), 'y', 'publisher')
    expect(next.publishers).toEqual(['x', 'y', 'z'])
    expect(withSharingRole(next, 'x', null).publishers).toEqual(['y', 'z'])
    expect(sharingRoleOf(next, 'nobody')).toBeNull()
    expect(sharingRoleOf(roster({ editors: ['u'], viewers: ['u'] }), 'u')).toBe('editor')
  })
})

describe('SharingCard', () => {
  const search = async () => []

  it('drops its corner frame where a panel frames it already', () => {
    const props = { roster: roster({}), access: { isRestricted: true, publicRole: null }, searchPeople: search }
    const { container, rerender } = render(<SharingCard {...props} />)
    expect(container.querySelector('.p-4')).not.toBeNull()
    rerender(<SharingCard {...props} framed={false} />)
    expect(container.querySelector('.p-4')).toBeNull()
    expect(container.querySelector('[data-slot="sharing-card"]')).not.toBeNull()
  })

  it('lists the roster by role, with the names it knows', () => {
    render(
      <SharingCard
        roster={roster({ editors: ['u1'], viewers: ['u2'] })}
        access={{ isRestricted: true, publicRole: null }}
        searchPeople={search}
        people={{ u1: { id: 'u1', name: 'Moss', handle: 'moss' }, u2: { id: 'u2', handle: 'lichen' } }}
      />,
    )
    expect(screen.getByText('Editors')).toBeTruthy()
    expect(screen.getByText('Viewers')).toBeTruthy()
    expect(screen.queryByText('Publishers')).toBeNull()
    expect(screen.getByText('Moss')).toBeTruthy()
    expect(screen.getByText('@lichen')).toBeTruthy()
  })

  it('shows someone listed twice once, in the higher role', () => {
    render(
      <SharingCard roster={roster({ editors: ['u1'], viewers: ['u1'] })} access={{ isRestricted: true, publicRole: null }} searchPeople={search} />,
    )
    expect(screen.getByText('Editors')).toBeTruthy()
    expect(screen.queryByText('Viewers')).toBeNull()
    expect(screen.getAllByText('u1')).toHaveLength(1)
  })

  it('removes a person through onRosterChange', () => {
    const onRosterChange = vi.fn()
    render(
      <SharingCard
        roster={roster({ publishers: ['u1', 'u2'] })}
        onRosterChange={onRosterChange}
        access={{ isRestricted: true, publicRole: null }}
        searchPeople={search}
        canManageRoles
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Remove collaborator u1' }))
    expect(onRosterChange).toHaveBeenCalledWith({ editors: [], publishers: ['u2'], viewers: [] })
  })

  it('is read-only for someone who may not manage the roster or access', () => {
    render(
      <SharingCard
        roster={roster({ viewers: ['u1'] })}
        access={{ isRestricted: false, publicRole: 'editor' }}
        searchPeople={search}
      />,
    )
    expect(screen.queryByRole('button', { name: /Remove collaborator/ })).toBeNull()
    expect(screen.getByText('Only the owner and editors can change who works on this.')).toBeTruthy()
    expect(screen.getByText('Only the owner can change who can reach this.')).toBeTruthy()
    // Anyone with the link shows the role they get.
    expect(screen.getByText('Anyone with the link')).toBeTruthy()
    expect(screen.getAllByText('Editor').length).toBeGreaterThan(0)
  })

  it('takes its words from labels', () => {
    render(
      <SharingCard
        roster={roster({ viewers: ['u1'] })}
        access={{ isRestricted: true, publicRole: null }}
        searchPeople={search}
        labels={{ title: 'Colaboración', headings: { viewer: 'Visualizadores' } }}
      />,
    )
    expect(screen.getByText('Colaboración')).toBeTruthy()
    expect(screen.getByText('Visualizadores')).toBeTruthy()
    expect(screen.getByText('Restricted')).toBeTruthy()
  })
})
