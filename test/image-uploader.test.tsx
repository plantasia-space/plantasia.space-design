import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { ImageUploader } from '../src/react/image-uploader'
import { NameRegeneratorControls } from '../src/react/name-regenerator-controls'

/** jsdom decodes no images: report the size the test says the next picked file has. */
let nextSize: { width: number; height: number } | null = { width: 1000, height: 1000 }
class FakeImage {
  onload: (() => void) | null = null
  onerror: (() => void) | null = null
  naturalWidth = 0
  naturalHeight = 0
  set src(_: string) {
    queueMicrotask(() => {
      if (!nextSize) return this.onerror?.()
      this.naturalWidth = nextSize.width
      this.naturalHeight = nextSize.height
      this.onload?.()
    })
  }
}

const originalImage = globalThis.Image
if (!('ResizeObserver' in globalThis)) {
  // The cropper measures its stage; jsdom does no layout, so an inert observer is enough.
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
}
beforeEach(() => {
  nextSize = { width: 1000, height: 1000 }
  globalThis.Image = FakeImage as unknown as typeof Image
  URL.createObjectURL = vi.fn(() => 'blob:x')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => {
  globalThis.Image = originalImage
})

const pngFile = (name = 'cover.png', bytes = 10) => new File([new Uint8Array(bytes)], name, { type: 'image/png' })
const input = () => document.querySelector('[data-slot="image-uploader"] input[type="file"]') as HTMLInputElement
const pick = (file: File) => fireEvent.change(input(), { target: { files: [file] } })

describe('ImageUploader', () => {
  it('rejects a source smaller than the minimum before cropping', async () => {
    const onError = vi.fn()
    nextSize = { width: 500, height: 900 }
    render(<ImageUploader upload={vi.fn()} onError={onError} minWidth={840} minHeight={840} />)
    pick(pngFile())
    await waitFor(() => expect(onError).toHaveBeenCalled())
    expect(onError.mock.calls[0][1]).toBe('dimensions')
    expect(onError.mock.calls[0][0]).toContain('840')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('rejects a file over maxBytes, and shows the message inline without onError', async () => {
    render(<ImageUploader upload={vi.fn()} maxBytes={5} labels={{ fileTooLarge: 'Too big ({maxMb} MB)' }} />)
    pick(pngFile('big.png', 10))
    expect((await screen.findByRole('alert')).textContent).toContain('Too big')
  })

  it('opens every picked image in the cropper', async () => {
    render(<ImageUploader upload={vi.fn()} cropperLabels={{ title: 'Crop it' }} />)
    pick(pngFile())
    expect(await screen.findByText('Crop it')).toBeTruthy()
  })

  it('opens a regenerated image in the cropper and passes the kingdom', async () => {
    const onRegenerate = vi.fn(async () => 'data:image/png;base64,AAAA')
    render(
      <ImageUploader
        upload={vi.fn()}
        onRegenerate={onRegenerate}
        kingdom="fungi"
        labels={{ regenerate: 'Draw one' }}
        cropperLabels={{ title: 'Crop it' }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Draw one' }))
    expect(await screen.findByText('Crop it')).toBeTruthy()
    expect(onRegenerate).toHaveBeenCalledWith({ kingdom: 'fungi' })
  })

  it('a stopped regenerate never opens the cropper', async () => {
    let answer: (url: string) => void = () => {}
    const onRegenerateStop = vi.fn()
    render(
      <ImageUploader
        upload={vi.fn()}
        onRegenerate={() => new Promise<string>((r) => (answer = r))}
        onRegenerateStop={onRegenerateStop}
        labels={{ regenerate: 'Draw one', stopRegeneration: 'Stop' }}
        cropperLabels={{ title: 'Crop it' }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Draw one' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }))
    expect(onRegenerateStop).toHaveBeenCalled()
    answer('data:image/png;base64,AAAA')
    await new Promise((r) => setTimeout(r, 0))
    expect(screen.queryByText('Crop it')).toBeNull()
    expect(screen.getByRole('button', { name: 'Draw one' })).toBeTruthy()
  })

  it('shows the current image and removes it', () => {
    const onRemove = vi.fn()
    render(<ImageUploader upload={vi.fn()} value="https://cdn/x.png" onRemove={onRemove} labels={{ remove: 'Remove' }} />)
    expect(screen.getByRole('img').getAttribute('src')).toBe('https://cdn/x.png')
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(onRemove).toHaveBeenCalled()
  })

  it('draws the frame shape and hides remove while disabled', () => {
    render(<ImageUploader upload={vi.fn()} value="https://cdn/x.png" frameShape="hexagon" disabled labels={{ remove: 'Remove' }} />)
    expect(document.querySelector('[data-slot="image-uploader-frame"]')?.className).toContain('hexagon-mask')
    expect(screen.queryByRole('button', { name: 'Remove' })).toBeNull()
  })
})

describe('NameRegeneratorControls', () => {
  const options = [
    { value: 'plantae', label: 'Flora' },
    { value: 'fungi', label: 'Fungi' },
  ]

  it('regenerates, and becomes a stop button while running', () => {
    const onRegenerate = vi.fn()
    const onStop = vi.fn()
    const { rerender } = render(
      <NameRegeneratorControls
        options={options}
        selectedValue="plantae"
        onSelect={vi.fn()}
        isRegenerating={false}
        onRegenerate={onRegenerate}
        onStop={onStop}
        variant="icons"
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Regenerate name' }))
    expect(onRegenerate).toHaveBeenCalled()
    rerender(
      <NameRegeneratorControls
        options={options}
        selectedValue="plantae"
        onSelect={vi.fn()}
        isRegenerating
        onRegenerate={onRegenerate}
        onStop={onStop}
        variant="icons"
        labels={{ stop: 'Halt' }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Halt' }))
    expect(onStop).toHaveBeenCalled()
  })
})
