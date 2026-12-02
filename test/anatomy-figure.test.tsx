import { render } from "@testing-library/react"
import { AnatomyFigure } from "../src/react/anatomy"

// jsdom has no IntersectionObserver or ResizeObserver: the figure waits for them, so stub them inert.
class Inert {
  observe() {}
  disconnect() {}
  unobserve() {}
}

describe("AnatomyFigure", () => {
  beforeEach(() => {
    vi.stubGlobal("IntersectionObserver", Inert)
    vi.stubGlobal("ResizeObserver", Inert)
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
  })

  it("shows the picture first, in the theme asked for, and moves nothing until it comes near", () => {
    const fetch = vi.fn()
    vi.stubGlobal("fetch", fetch)
    const { container } = render(<AnatomyFigure base="/figures/landing" name="hero" narrow="hero-narrow" theme="light" />)
    const img = container.querySelector("img")
    expect(img?.getAttribute("src")).toBe("/figures/landing/hero-light.svg")
    expect(container.querySelector("source")?.getAttribute("srcset")).toBe("/figures/landing/hero-narrow-light.svg")
    expect(fetch).not.toHaveBeenCalled()
  })

  it("is decoration without a label, and an image with one", () => {
    const { container, rerender } = render(<AnatomyFigure base="/f" name="a" />)
    const box = container.querySelector('[data-slot="anatomy-figure"]')
    expect(box?.getAttribute("aria-hidden")).toBe("true")
    rerender(<AnatomyFigure base="/f" name="a" label="A machine" />)
    expect(box?.getAttribute("role")).toBe("img")
    expect(box?.getAttribute("aria-label")).toBe("A machine")
  })
})
