import * as React from 'react'
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from '../../dropdown-menu'
import { FoldRow, type FoldGroup } from './fold-row'

export interface SurfaceOption {
  value: string
  label: string
}

/** A view or surface tab: the small one on a phone, the big one with room. */
export function TabButton({ on, onClick, children, big, ink, title }: { on: boolean; onClick: () => void; children: React.ReactNode; big?: boolean; ink: string; title?: string }) {
  const pad = big ? 14 : 10
  return (
    <button
      type="button"
      onClick={onClick}
      data-hint={title}
      aria-pressed={on}
      className="hover:text-foreground"
      style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6, height: big ? 36 : 32, padding: `0 ${pad}px`, border: 'none', background: on && big ? 'color-mix(in oklab, var(--foreground) 8%, transparent)' : 'transparent', font: 'inherit', fontSize: big ? 13.5 : 11.5, fontWeight: on && big ? 700 : 400, cursor: 'pointer', color: on ? 'var(--foreground)' : 'var(--muted-foreground)' }}
    >
      {children}
      <span aria-hidden style={{ position: 'absolute', left: pad, right: pad, bottom: big ? 0 : 3, height: 2, pointerEvents: 'none', background: ink, opacity: on ? 1 : 0 }} />
    </button>
  )
}


export interface SurfaceTitleProps {
  /** The surfaces a host offers (the piano roll, a Step sequencer, an Arpeggiator…): any number. */
  options: ReadonlyArray<SurfaceOption>
  /** The one shown. */
  value: string
  onChange?: (value: string) => void
  /** Every surface as a tab in a row instead of the dropdown (a FoldRow decides by the room). */
  tabs?: boolean
  /** The tabs' size: the big one with room, the small one on a phone (the views' size beside it). */
  big?: boolean
  /** Draw the dropdown's trigger as a plain span (a FoldRow's hidden probe measures it; no menu). */
  probe?: boolean
  /** The tabs' underline colour. */
  ink?: string
  className?: string
  style?: React.CSSProperties
}

/**
 * The name of the input surface shown, as a title; with more than one surface to show, a chevron and a
 * dropdown of them. The surface is one level above a surface's own views (Notes · Envelopes): the
 * title at the block's left, the views at its right, one row (Bruna, 21 Oct).
 */
export function SurfaceTitle({ options, value, onChange, tabs = false, big = true, probe = false, ink = 'var(--highlight)', className, style }: SurfaceTitleProps) {
  // A value no option names is shown as it is: the title never claims a surface the host is not showing.
  const shown = options.find((o) => o.value === value) ?? { value, label: value }
  const title: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 4, height: 32, padding: '0 8px', border: 'none', background: 'transparent', font: 'inherit', fontSize: 12.5, fontWeight: 500, color: 'var(--foreground)', whiteSpace: 'nowrap', ...style }
  if (options.length < 2 || !onChange) return <span data-slot="surface-title" className={className} style={title}>{shown.label}</span>
  if (tabs) {
    return (
      <span data-slot="surface-title" data-tabs="" className={className} style={{ display: 'inline-flex', alignItems: 'center', gap: 2, ...style }}>
        {options.map((o) => (
          <TabButton key={o.value} big={big} ink={ink} on={o.value === shown.value} onClick={() => onChange(o.value)}>{o.label}</TabButton>
        ))}
      </span>
    )
  }
  const chevron = <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden style={{ opacity: 0.6 }}><path d="M6 9l6 6 6-6" /></svg>
  if (probe) return <span className={className} style={title}>{shown.label}{chevron}</span>
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" data-slot="surface-title" aria-label={`Surface: ${shown.label}`} className={className} style={{ ...title, cursor: 'pointer' }}>
          {shown.label}
          {chevron}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" data-slot="surface-title-menu" className="rounded-none min-w-[12rem]">
        <DropdownMenuRadioGroup value={shown.value} onValueChange={onChange}>
          {options.map((o) => (
            <DropdownMenuRadioItem key={o.value} value={o.value}>{o.label}</DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}


/** What a host offers to pick from: the surfaces, the one shown, and the host's word on tabs. */
export interface SurfacePick {
  options: ReadonlyArray<SurfaceOption>
  value: string
  onChange?: (value: string) => void
  /** Tabs or the dropdown, forced; unset = whichever fits the row (a FoldRow measures). */
  tabs?: boolean
}

/** The ladder a FoldRow steps down: big tabs → small tabs → the title with a dropdown. */
export function surfaceTitleGroup({ options, value, onChange, tabs }: SurfacePick, ink?: string): FoldGroup {
  return {
    fold: tabs === undefined ? undefined : !tabs,
    full: <SurfaceTitle options={options} value={value} onChange={onChange} tabs ink={ink} />,
    small: <SurfaceTitle options={options} value={value} onChange={onChange} tabs big={false} ink={ink} />,
    folded: <SurfaceTitle options={options} value={value} onChange={onChange} ink={ink} />,
    probe: <SurfaceTitle options={options} value={value} onChange={onChange} probe />,
  }
}

/**
 * What a surface is editing ("World I · Clip 1"), as the name of the work, not a control: the host's
 * icon for it (the body's glyph), else a small dot, in the tabs' ink, then the words, muted, cut short with an ellipsis past 16rem (40 % of a narrow
 * viewport, measured as it shows) or the room the row leaves it. Never a button: no hover, no
 * pointer, nothing to press. Centred in a surface's title row (a FoldRow's `center`).
 */
export function SurfaceCaption({ text, icon, ink = 'var(--highlight)' }: { text: string; icon?: React.ReactNode; ink?: string }) {
  return (
    <span data-slot="surface-caption" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, minWidth: 0, maxWidth: 'min(40vw, 16rem)', cursor: 'default', userSelect: 'none' }}>
      {icon
        ? <span aria-hidden data-slot="surface-caption-icon" style={{ flex: 'none', display: 'inline-flex', width: 14, height: 14, color: ink }}>{icon}</span>
        : <span aria-hidden style={{ flex: 'none', width: 6, height: 6, borderRadius: '50%', background: ink }} />}
      <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12, color: 'var(--muted-foreground)' }}>{text}</span>
    </span>
  )
}

/** A title row's centre from a host's caption (a FoldRow's `center`): nothing without words. */
export function surfaceCaptionNode(caption: string | undefined, icon?: React.ReactNode, ink?: string): React.ReactNode {
  return caption ? <SurfaceCaption text={caption} icon={icon} ink={ink} /> : undefined
}

export interface SurfaceTitleRowProps {
  surfaces: SurfacePick
  /** What the surface is editing, centred in the row (SurfaceCaption). */
  caption?: string
  /** The caption's icon in place of its dot (the body's glyph), 14 px. */
  captionIcon?: React.ReactNode
  /** The host's controls in the row's left corner (the module's power, then its action), never folded. */
  start?: React.ReactNode
  /** The host's controls at the row's right end, never folded. */
  end?: React.ReactNode
  ink?: string
  /** The row's data-slot. */
  slot?: string
  className?: string
  style?: React.CSSProperties
}

/** The surfaces' title row on its own, above a surface that does not draw it in its first row. */
export function SurfaceTitleRow({ surfaces, caption, captionIcon, start, end, ink, slot = 'surface-title-row', className, style }: SurfaceTitleRowProps) {
  const groups = React.useMemo(() => [surfaceTitleGroup(surfaces, ink)], [surfaces.options, surfaces.value, surfaces.onChange, surfaces.tabs, ink])
  return <FoldRow slot={slot} className={className} style={style} groups={groups} center={surfaceCaptionNode(caption, captionIcon, ink)} start={start} end={end} />
}
