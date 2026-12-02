/**
 * DropdownMenuSub `inline`: the submenu opens as an accordion inside the menu, under its trigger,
 * never as a panel beside it.
 */
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../src/react/dropdown-menu'

function renderMenu() {
  return render(
    <DropdownMenu open>
      <DropdownMenuTrigger>More</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub inline>
          <DropdownMenuSubTrigger>Legal</DropdownMenuSubTrigger>
          <DropdownMenuSubContent>
            <DropdownMenuItem>Terms</DropdownMenuItem>
            <DropdownMenuSub inline>
              <DropdownMenuSubTrigger>More legal</DropdownMenuSubTrigger>
              <DropdownMenuSubContent>
                <DropdownMenuItem>Cookies</DropdownMenuItem>
              </DropdownMenuSubContent>
            </DropdownMenuSub>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuItem>Docs</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>,
  )
}

describe('DropdownMenuSub inline', () => {
  afterEach(cleanup)

  it('keeps its rows closed until the trigger is picked, then shows them inside the menu', () => {
    renderMenu()
    const trigger = screen.getByRole('menuitem', { name: 'Legal' })
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menuitem', { name: 'Terms' })).toBeNull()

    fireEvent.click(trigger)

    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    const terms = screen.getByRole('menuitem', { name: 'Terms' })
    // In place, in the same menu: no second menu panel is portalled beside it.
    expect(screen.getAllByRole('menu')).toHaveLength(1)
    expect(screen.getByRole('menu').contains(terms)).toBe(true)
    // The menu stays open after the trigger is picked.
    expect(screen.getByRole('menuitem', { name: 'Docs' })).toBeTruthy()
  })

  it('closes again on a second pick, and nests', () => {
    renderMenu()
    const trigger = screen.getByRole('menuitem', { name: 'Legal' })
    fireEvent.click(trigger)
    fireEvent.click(screen.getByRole('menuitem', { name: 'More legal' }))
    expect(screen.getByRole('menuitem', { name: 'Cookies' })).toBeTruthy()

    fireEvent.click(trigger)
    expect(screen.queryByRole('menuitem', { name: 'Terms' })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: 'Cookies' })).toBeNull()
  })

  it('opens with ArrowRight and closes with ArrowLeft', () => {
    renderMenu()
    const trigger = screen.getByRole('menuitem', { name: 'Legal' })
    fireEvent.keyDown(trigger, { key: 'ArrowRight' })
    expect(screen.getByRole('menuitem', { name: 'Terms' })).toBeTruthy()
    fireEvent.keyDown(trigger, { key: 'ArrowLeft' })
    expect(screen.queryByRole('menuitem', { name: 'Terms' })).toBeNull()
  })
})
