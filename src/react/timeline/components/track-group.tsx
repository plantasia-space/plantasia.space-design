"use client"

import * as React from 'react'
import { ChevronDown, ChevronRight } from 'lucide-react'

import { cn } from '../../utils'
import { TIMELINE_GUTTER } from './track-row'

export interface TrackGroupProps extends Omit<React.ComponentProps<'div'>, 'onToggle'> {
  /** Group label (e.g. "AUDIO", "VISUAL", "WORLD"). */
  label: React.ReactNode
  /** Right-of-label meta (e.g. "4 tracks", "collapsed · 3"). */
  meta?: React.ReactNode
  /** Collapsed state (controlled). When collapsed, render a merged-summary lane instead of rows. */
  collapsed?: boolean
  onToggle?: (collapsed: boolean) => void
  /** Left gutter width — keep equal to the rows' gutter (default {@link TIMELINE_GUTTER}). */
  gutter?: number
  /** Leading icon for the group identity. */
  icon?: React.ReactNode
  /** Lane content shown next to the header row (e.g. a merged summary when collapsed). */
  laneSummary?: React.ReactNode
  /** The group's track rows (rendered when not collapsed). */
  children?: React.ReactNode
}

/**
 * TrackGroup — a collapsible band of related lanes (Audio / Visual / World / Capture).
 * The header row carries a chevron that toggles `collapsed`; collapsed groups show the
 * `laneSummary` (a merged overview) in place of their rows. Controlled — the consumer
 * owns the `collapsed` state so it can persist it. Keep `gutter` equal to the rows'.
 */
export function TrackGroup({
  label,
  meta,
  collapsed = false,
  onToggle,
  gutter = TIMELINE_GUTTER,
  icon,
  laneSummary,
  className,
  children,
  ...props
}: TrackGroupProps) {
  return (
    <div data-slot="track-group" data-collapsed={collapsed} className={cn(className)} {...props}>
      <div className="flex h-6 border-b border-border bg-muted/30">
        <button
          type="button"
          aria-expanded={!collapsed}
          onClick={() => onToggle?.(!collapsed)}
          className="flex flex-none items-center gap-2 border-r border-border bg-background px-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-highlight"
          // Opaque divider in the gutter's own z-layer so the playhead can't bleed through the row's
          // 1px border seam behind the frozen column (see TrackRow).
          style={{ width: gutter, position: 'sticky', left: 0, zIndex: 23, boxShadow: '0 1px 0 0 var(--border)' }}
        >
          {collapsed ? (
            <ChevronRight className="size-3 text-muted-foreground" aria-hidden />
          ) : (
            <ChevronDown className="size-3 text-muted-foreground" aria-hidden />
          )}
          {icon}
          <span className="font-mono text-[9px] uppercase tracking-wide text-foreground">{label}</span>
          {meta != null && <span className="font-mono text-[8px] text-muted-foreground">{meta}</span>}
        </button>
        <div className="relative min-w-0 flex-1">{collapsed && laneSummary}</div>
      </div>
      {!collapsed && children}
    </div>
  )
}
