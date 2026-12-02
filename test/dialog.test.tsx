/**
 * DialogContent — the corner close button is optional, for dialogs that must only be left
 * through their own actions.
 */
import * as React from 'react'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'

import { Dialog, DialogContent, DialogDescription, DialogTitle } from '../src/react/dialog'

function renderDialog(props: Partial<React.ComponentProps<typeof DialogContent>> = {}) {
  return render(
    <Dialog open>
      <DialogContent {...props}>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Description</DialogDescription>
      </DialogContent>
    </Dialog>,
  )
}

describe('DialogContent', () => {
  afterEach(cleanup)

  it('renders the close button by default', () => {
    renderDialog()
    expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy()
  })

  it('leaves the close button out when showCloseButton is false', () => {
    renderDialog({ showCloseButton: false })
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull()
    expect(document.querySelector('[data-slot="dialog-close"]')).toBeNull()
  })
})
