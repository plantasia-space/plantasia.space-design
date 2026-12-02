import * as React from 'react'

export interface FoldGroup {
  /** The group with room: a row of big tabs. */
  full: React.ReactNode
  /** The group with less room: the same tabs, small. Unset = no small step for this group. */
  small?: React.ReactNode
  /** The group folded: a title with a dropdown. */
  folded: React.ReactNode
  /** What the hidden probe measures for the folded side, when `folded` must not render twice (a menu). */
  probe?: React.ReactNode
  /** The host's word: true = always folded, false = never. Unset = whatever fits. */
  fold?: boolean
}

export interface FoldRowProps {
  /** Left to right. The LAST group folds first: the views before the surfaces. */
  groups: ReadonlyArray<FoldGroup>
  gap?: number
  /**
   * What the row names, centred in it (the editing context: "World I · Clip 1"): never folded. The
   * groups fold to leave it its width; only when they are all folded is it cut short with an ellipsis.
   * With it the first group sits in the left half and the others in the right one, so it stays in the
   * middle of the row while the sides have room (the sides are not folded further to keep it there: with
   * uneven sides on a tight row it sits off the middle). Rendered twice, once hidden to be measured: words,
   * never a control or anything with state.
   */
  center?: React.ReactNode
  /**
   * The host's own controls in the row's left corner, before the groups (a module's power, then its
   * action): never folded.
   */
  start?: React.ReactNode
  /** The host's own controls at the row's right end, after the groups: never folded. */
  end?: React.ReactNode
  /** The row's data-slot. */
  slot?: string
  className?: string
  style?: React.CSSProperties
}

/** What one group draws at a level of the ladder. */
export type FoldState = 'full' | 'small' | 'folded'

/**
 * The ladder: level 0 = every group full (big tabs); level 1 = every group small; level 1 + k = the
 * last k groups folded, the rest small. A forced group is folded or never folded whatever the level
 * (never folded still goes small). A group with no small side draws full where it would be small.
 */
export function foldStates(n: number, level: number, forced: ReadonlyArray<boolean | undefined>): FoldState[] {
  const out: FoldState[] = []
  for (let i = 0; i < n; i++) {
    const fold = forced[i] ?? (level >= 1 && i >= n - (level - 1))
    out.push(fold ? 'folded' : level >= 1 ? 'small' : 'full')
  }
  return out
}

/**
 * The lowest level of the ladder whose measured widths (plus the gaps) fit the room; the top of the
 * ladder when none does. `small[i]` is `full[i]` for a group without a small side.
 */
export function pickFold(full: ReadonlyArray<number>, small: ReadonlyArray<number>, folded: ReadonlyArray<number>, forced: ReadonlyArray<boolean | undefined>, room: number, gap: number): number {
  const n = full.length
  const width = (level: number) => foldStates(n, level, forced).reduce((w, st, i) => w + (st === 'folded' ? folded[i] : st === 'small' ? small[i] : full[i]), gap * Math.max(0, n - 1))
  const top = n + 1
  for (let level = 0; level <= top; level++) if (width(level) <= room) return level
  return top
}

/**
 * The room a split row (a `center` or an `end`) leaves its groups, as `pickFold` counts it: the row less
 * its two column gaps, the centre's width and the end's (with its gap after the right side's groups);
 * `pickFold`'s gap between the first group and the second is the columns', so it is given back. Never
 * below 0: a row too narrow for the centre and the end folds every group.
 */
export function splitRoom(width: number, gap: number, groups: number, center: number, end: number | null): number {
  // With an end and a right side, the end's gap and pickFold's columns' gap are the same one.
  const room = width - 2 * gap - center - (end ?? 0) + (groups > 1 && end === null ? gap : 0)
  return Math.max(0, room)
}

/**
 * A row of tab groups that steps down as the room runs out: big tabs, then small tabs, then the last
 * group folded into a dropdown, then every group folded. The surfaces (Piano roll · Step sequencer ·
 * Sampler) at the left, the views (Notes · Envelopes) at the right: on a phone with three surfaces both
 * fold, with one surface neither. The choice comes from measuring (a hidden probe of every group every
 * way against the row's width), never from a breakpoint: a row with five surfaces folds sooner than a
 * row with one, and a pixel more room never folds more (Bruna, 21 Oct).
 */
export function FoldRow({ groups, center, start, end, gap = 8, slot = 'fold-row', className, style }: FoldRowProps) {
  const rowRef = React.useRef<HTMLDivElement>(null)
  const probeRef = React.useRef<HTMLDivElement>(null)
  const endRef = React.useRef<HTMLSpanElement>(null)
  const startRef = React.useRef<HTMLSpanElement>(null)
  const split = center != null || end != null || start != null
  const [level, setLevel] = React.useState(0)
  const n = groups.length
  const forced = groups.map((g) => g.fold)

  const measure = React.useCallback(() => {
    const row = rowRef.current
    const probe = probeRef.current
    if (!row || !probe) return
    const width = row.clientWidth - (parseFloat(getComputedStyle(row).paddingLeft) || 0) - (parseFloat(getComputedStyle(row).paddingRight) || 0)
    // Not laid out yet (hidden, jsdom): keep the level.
    if (width <= 0) return
    // The end's controls and the centre's words never fold: the groups get what they leave.
    const centre = probe.querySelector<HTMLElement>('[data-probe-center]')
    const lead = startRef.current ? startRef.current.offsetWidth + gap : 0
    const room = split ? Math.max(0, splitRoom(width, gap, n, centre?.offsetWidth ?? 0, endRef.current ? endRef.current.offsetWidth : null) - lead) : width
    const spans = probe.querySelectorAll<HTMLElement>('[data-probe]')
    const full: number[] = []
    const small: number[] = []
    const folded: number[] = []
    spans.forEach((s) => (s.dataset.probe === 'full' ? full : s.dataset.probe === 'small' ? small : folded).push(s.offsetWidth))
    if (full.length !== n || small.length !== n || folded.length !== n) return
    setLevel(pickFold(full, small, folded, forced, room, gap))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, gap, forced.join(','), split, end != null, start != null])

  // Measured once, then whenever the row or the probe changes size (the probe grows when a label does):
  // never on every render of the host, which a drag re-renders per pointer move.
  React.useLayoutEffect(() => {
    measure()
    const row = rowRef.current
    const probe = probeRef.current
    if (!row || !probe || typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(row)
    ro.observe(probe)
    if (endRef.current) ro.observe(endRef.current)
    if (startRef.current) ro.observe(startRef.current)
    return () => ro.disconnect()
  }, [measure])

  // max-content: the probe is never clamped by the row, so a group wider than the row measures wider
  // (clamped, it would measure as the row and "fit").
  const probeStyle: React.CSSProperties = { position: 'absolute', left: 0, top: 0, width: 'max-content', height: 0, overflow: 'hidden', visibility: 'hidden', pointerEvents: 'none', whiteSpace: 'nowrap' }
  const states = foldStates(n, level, forced)
  const group = (i: number) => {
    const g = groups[i]
    const st = states[i]
    return <span key={i} data-group={st} style={{ display: 'inline-flex', alignItems: 'center', minWidth: 0, flex: 'none' }}>{st === 'folded' ? g.folded : st === 'small' ? g.small ?? g.full : g.full}</span>
  }
  // Split: three columns, the sides as wide as each other while the room allows (so the centre is the
  // row's middle), never narrower than what they hold; the centre takes what is left, down to nothing.
  const cell: React.CSSProperties = { display: 'flex', alignItems: 'center', gap, minWidth: 0 }
  return (
    <div ref={rowRef} data-slot={slot} data-fold={level} className={className} style={split
      ? { position: 'relative', display: 'grid', gridTemplateColumns: 'minmax(max-content, 1fr) minmax(0, max-content) minmax(max-content, 1fr)', alignItems: 'center', columnGap: gap, minWidth: 0, ...style }
      : { position: 'relative', display: 'flex', alignItems: 'center', justifyContent: n > 1 ? 'space-between' : 'flex-start', gap, minWidth: 0, ...style }}>
      {split ? (
        <>
          <span style={cell}>
            {start != null && <span ref={startRef} data-slot={`${slot}-start`} style={{ display: 'inline-flex', alignItems: 'center', gap: 8, flex: 'none' }}>{start}</span>}
            {n > 0 && group(0)}
          </span>
          <span data-slot={`${slot}-center`} style={{ ...cell, justifyContent: 'safe center', overflow: 'hidden' }}>{center}</span>
          <span style={{ ...cell, justifyContent: 'flex-end' }}>
            {groups.slice(1).map((_, i) => group(i + 1))}
            {end != null && <span ref={endRef} data-slot={`${slot}-end`} style={{ display: 'inline-flex', alignItems: 'center', flex: 'none' }}>{end}</span>}
          </span>
        </>
      ) : states.map((_, i) => group(i))}
      <div ref={probeRef} aria-hidden style={probeStyle}>
        {groups.map((g, i) => (
          <React.Fragment key={i}>
            <span data-probe="full" style={{ display: 'inline-flex', alignItems: 'center', width: 'max-content' }}>{g.full}</span>
            <span data-probe="small" style={{ display: 'inline-flex', alignItems: 'center', width: 'max-content' }}>{g.small ?? g.full}</span>
            <span data-probe="folded" style={{ display: 'inline-flex', alignItems: 'center', width: 'max-content' }}>{g.probe ?? g.folded}</span>
          </React.Fragment>
        ))}
        {center != null && <span data-probe-center="" style={{ display: 'inline-flex', alignItems: 'center', width: 'max-content' }}>{center}</span>}
      </div>
    </div>
  )
}
