import * as React from "react"

/** A figure built as one module: its drawing (`svg`) and `mount(root, say)`, which returns its cleanup. */
export interface AnatomyModule {
  svg: string
  mount: (root: HTMLElement, say: (text: string) => void) => (() => void) | void
}

/**
 * Import a figure module by URL. It is a static file, not part of the bundle: the browser imports it
 * out of the bundler's sight. The importer is made on the first call, so a page that never loads a
 * module never evaluates it (a page with a Content-Security-Policy must allow it to use this).
 */
let importer: ((url: string) => Promise<AnatomyModule>) | null = null
export const loadAnatomyModule = (url: string): Promise<AnatomyModule> => {
  importer ??= new Function("url", "return import(url)") as (url: string) => Promise<AnatomyModule>
  return importer(url)
}

/**
 * Mount a figure module on `stageRef`: puts its drawing on the stage and mounts it. Returns what the
 * figure says as it moves (for the page to write under it) and whether it failed to load.
 */
export function useAnatomyModule(url: string, stageRef: React.RefObject<HTMLElement | null>) {
  const [readout, setReadout] = React.useState("")
  const [missing, setMissing] = React.useState(false)
  React.useEffect(() => {
    let unmount: (() => void) | void
    let gone = false
    // a new figure starts clean: nothing said yet, and not missing until it fails
    setReadout("")
    setMissing(false)
    loadAnatomyModule(url)
      .then((figure) => {
        if (gone || !stageRef.current) return
        stageRef.current.innerHTML = figure.svg
        unmount = figure.mount(stageRef.current, setReadout)
      })
      .catch(() => {
        if (!gone) setMissing(true)
      })
    return () => {
      gone = true
      unmount?.()
      if (stageRef.current) stageRef.current.innerHTML = ""
    }
  }, [url, stageRef])
  return { readout, missing }
}
