import * as React from "react"

/** A value that is controlled (`value` given) or kept inside, and the setter that reports it. */
export function useControllable<T>(value: T | undefined, defaultValue: T, onChange?: (next: T) => void) {
  const [inner, setInner] = React.useState(defaultValue)
  const controlled = value !== undefined
  const current = controlled ? value : inner
  // The latest onChange, read when it fires: a host's inline callback must not give a component's
  // context a new value (and re-render everything under it) on each of its renders.
  const changed = React.useRef(onChange)
  changed.current = onChange
  const set = React.useCallback(
    (next: T) => {
      if (!controlled) setInner(next)
      changed.current?.(next)
    },
    [controlled]
  )
  return [current, set] as const
}
