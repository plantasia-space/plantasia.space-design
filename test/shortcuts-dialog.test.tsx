// @vitest-environment jsdom
import { act } from "react"
import { createRoot } from "react-dom/client"
import { afterEach, describe, expect, it } from "vitest"
import type { Root } from "react-dom/client"
import { CommandMenu } from "../src/react/command-menu"
import { ShortcutsDialog } from "../src/react/shortcuts-dialog"

const sections = [
  { id: "play", label: "Play", items: [
    { id: "jam", label: "Jamming", keys: [["A"]] },
    { id: "undo", label: "Undo", keys: [["⌘", "Z"]] },
    { id: "none", label: "World", keys: [] },
  ] },
  { id: "studio", label: "Studio", items: [{ id: "map", label: "Map", keys: [["⇧", "M"]] }] },
]

let host: HTMLDivElement | null = null
let mounted: Root | null = null
// Unmounted here, so a failed test never leaves a portal behind for the next one.
afterEach(() => {
  if (mounted) act(() => mounted!.unmount())
  mounted = null
  host?.remove()
  host = null
})

function render() {
  host = document.createElement("div")
  document.body.append(host)
  const root = createRoot(host)
  mounted = root
  act(() => {
    root.render(
      <ShortcutsDialog
        open
        onOpenChange={() => {}}
        title="Keyboard shortcuts"
        sections={sections}
        searchLabel="Search shortcuts"
        emptyLabel={(q) => `Nothing for ${q}`}
        noKeyLabel="No key"
      />
    )
  })
  return root
}

const rows = () => [...document.querySelectorAll('[data-slot="shortcuts-dialog-item"]')].map((row) => row.textContent)

describe("ShortcutsDialog", () => {
  it("lists every section's actions with their keys", () => {
    render()
    expect(rows()).toEqual(["JammingA", "Undo⌘Z", "WorldNo key", "Map⇧M"])
    expect(document.body.textContent).toContain("Studio")
  })

  it("searches what an action does and its keys", () => {
    render()
    const input = document.querySelector<HTMLInputElement>('input[type="search"]')!
    const type = (value: string) =>
      act(() => {
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
        setter.call(input, value)
        input.dispatchEvent(new Event("input", { bubbles: true }))
      })
    type("map")
    expect(rows()).toEqual(["Map⇧M"])
    type("⌘")
    expect(rows()).toEqual(["Undo⌘Z"])
    type("⌘Z")
    expect(rows()).toEqual(["Undo⌘Z"])
    type("zzz")
    expect(rows()).toEqual([])
    expect(document.body.textContent).toContain("Nothing for zzz")
  })
})

describe("CommandMenu", () => {
  // The command list measures itself and scrolls the active row into view; jsdom has neither.
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as never
  Element.prototype.scrollIntoView ??= () => {}
  it("lists the groups with each command's key, and runs the one picked after closing", async () => {
    host = document.createElement("div")
    document.body.append(host)
    mounted = createRoot(host)
    const ran: string[] = []
    let open = true
    act(() => {
      mounted!.render(
        <CommandMenu
          open
          onOpenChange={(next) => { open = next }}
          title="Commands"
          placeholder="Search commands"
          emptyLabel="Nothing"
          groups={[
            { id: "go", label: "Go to", items: [{ id: "home", label: "Home", keys: ["G", "H"], onSelect: () => ran.push("home") }] },
            { id: "empty", label: "Empty", items: [] },
          ]}
        />
      )
    })
    const items = [...document.querySelectorAll("[cmdk-item]")]
    expect(items.map((item) => item.textContent)).toEqual(["HomeGH"])
    expect(document.querySelectorAll('[data-slot="shortcut-keys"] [data-slot="kbd"], [data-slot="shortcut-keys"] kbd').length).toBe(2)
    expect(document.body.textContent).not.toContain("Empty")
    act(() => (items[0] as HTMLElement).click())
    expect(open).toBe(false)
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
    expect(ran).toEqual(["home"])
  })

  it("with scopes opens bare, shows rows once typed, switches scope with Tab and asks the search", async () => {
    host = document.createElement("div")
    document.body.append(host)
    mounted = createRoot(host)
    const asked: string[] = []
    const opened: string[] = []
    act(() => {
      mounted!.render(
        <CommandMenu
          open
          onOpenChange={() => {}}
          title="Commands"
          placeholder="Search commands"
          emptyLabel="Nothing"
          groups={[{ id: "go", label: "Go to", items: [{ id: "home", label: "Home", onSelect: () => {} }] }]}
          scopes={[
            { id: "actions", label: "Actions", icon: null, placeholder: "Actions" },
            {
              id: "content",
              label: "Content",
              icon: null,
              placeholder: "Tracks, worlds",
              search: async (query) => {
                asked.push(query)
                return [{ id: "tracks", label: "Tracks", items: [{ id: "t1", title: "Moss drone", onSelect: () => opened.push("t1") }] }]
              },
              more: { label: "See all", onSelect: (query) => opened.push(`more:${query}`) },
            },
          ]}
        />
      )
    })
    const input = document.querySelector("[cmdk-input]") as HTMLInputElement
    expect(document.querySelectorAll("[cmdk-item]").length).toBe(0)
    const type = (text: string) => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!
      act(() => {
        setter.call(input, text)
        input.dispatchEvent(new Event("input", { bubbles: true }))
      })
    }
    type("hom")
    expect([...document.querySelectorAll("[cmdk-item]")].map((item) => item.textContent)).toEqual(["Home"])
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", bubbles: true, cancelable: true }))
    })
    expect(input.placeholder).toBe("Tracks, worlds")
    expect(input.value).toBe("hom")
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 260))
    })
    expect(asked).toEqual(["hom"])
    expect([...document.querySelectorAll("[cmdk-item]")].map((item) => item.textContent)).toEqual(["Moss drone", "See all↵"])
    // The first result is selected after the switch, and Enter opens it.
    expect(document.querySelector('[cmdk-item][aria-selected="true"]')?.textContent).toBe("Moss drone")
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }))
    })
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)))
    expect(opened).toEqual(["t1"])
    act(() => {
      input.dispatchEvent(new KeyboardEvent("keydown", { key: "Tab", shiftKey: true, bubbles: true, cancelable: true }))
    })
    expect(input.placeholder).toBe("Actions")
    expect(document.querySelector('[cmdk-item][aria-selected="true"]')?.textContent).toBe("Home")
  })
})
