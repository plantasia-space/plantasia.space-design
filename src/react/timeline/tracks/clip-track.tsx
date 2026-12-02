"use client"

import * as React from 'react'
import { Volume2, VolumeX } from 'lucide-react'

import { cn } from '../../utils'
import { useIsMobileNav } from '../../use-viewport'
import { useFocusedFieldEdit, useFocusedFieldEditAvailable } from '../../focused-field-edit'
import { TrackRow } from '../components/track-row'
import { Clip, type ClipMoveIntent } from '../components/clip'
import { LaneToggleButton, type LaneToggle } from '../components/lane-toggle'
import type { TrackReorderRowProps } from '../hooks/use-track-reorder'
import type { ClipSpec, TimelineViewportValue, TrackKind } from '../types'

export interface ClipTrackProps {
  /** Track name shown in the gutter. */
  name: string
  /** When set, the name becomes inline-editable (double-click) — fires the new name (app persists). */
  onRename?: (name: string) => void
  /** A left colour rail identifying the channel (any CSS colour). */
  railColor?: string
  /** Make the rail an editable colour swatch — fires the chosen colour (app persists). */
  onRailColor?: (color: string) => void
  /** Optional sub-label under the name (e.g. "audio clip", "4 blocks"). */
  subtitle?: React.ReactNode
  /** The positioned blocks on this lane. */
  clips: ClipSpec[]
  /** Kind tag → `data-track-kind` (apps skin per kind via CSS). */
  kind: TrackKind
  /** Leading identity icon. */
  icon?: React.ReactNode
  viewport?: TimelineViewportValue | null
  gutter?: number
  height?: number
  dragHandle?: boolean
  /** Drag-to-reorder wiring from {@link useTrackReorder} (`reorder.rowProps(index)`). */
  reorder?: TrackReorderRowProps
  /** Fired on clip click with (id, additive=shiftKey). */
  onSelectClip?: (id: string, additive: boolean) => void
  /** Drag a clip body to move — proposed `{startSec,endSec}` per clip id (app commits). */
  onMoveClip?: (id: string, next: ClipMoveIntent) => void
  /** Drag a clip edge to trim — proposed seconds for the dragged edge (app commits). */
  onTrimClip?: (id: string, edge: 'start' | 'end', sec: number) => void
  /** When provided, render an audio MUTE toggle (speaker) in the gutter; `muted` dims the lane. */
  muted?: boolean
  onMuteToggle?: (muted: boolean) => void
  /**
   * A non-audio lane toggle (visibility/bypass) with a kind-appropriate icon — use INSTEAD of
   * `muted`/`onMuteToggle` for visual/world/automation lanes (a speaker on an image lane is wrong).
   * Ignored when `onMuteToggle` is set (audio mute wins). The lane dims when `!toggle.active`.
   */
  toggle?: LaneToggle
  /**
   * Override how a clip renders (waveform, thumbnails, badges, …). Defaults to a plain
   * {@link Clip}. The render-prop receives the clip + the resolved viewport so custom
   * content can position itself in the same coordinate system.
   */
  renderClip?: (clip: ClipSpec, viewport?: TimelineViewportValue | null) => React.ReactNode
  className?: string
}

/**
 * ClipTrack — the generic clip lane the typed track components (Audio/Video/Image/Shape)
 * are built on: a {@link TrackRow} whose lane maps `clips` to positioned {@link Clip}s.
 * Exported on its own so a consumer can make a custom track kind without a new component.
 * Presentation only; selection is emitted, not owned.
 */
export function ClipTrack({
  name,
  onRename,
  railColor,
  onRailColor,
  subtitle,
  clips,
  kind,
  icon,
  viewport,
  gutter,
  height,
  dragHandle,
  reorder,
  onSelectClip,
  onMoveClip,
  onTrimClip,
  renderClip,
  muted,
  onMuteToggle,
  toggle,
  className,
}: ClipTrackProps) {
  // Normalize to one gutter toggle: audio mute (speaker) is sugar for a LaneToggle and wins
  // when wired; otherwise the caller's `toggle` (eye/power/…) drives a non-audio lane.
  const laneToggle: LaneToggle | undefined = onMuteToggle
    ? {
        active: !muted,
        onToggle: (on) => onMuteToggle(!on),
        iconOn: <Volume2 className="size-3.5" />,
        iconOff: <VolumeX className="size-3.5" />,
        label: ['Mute track', 'Unmute track'],
      }
    : toggle
  const laneOff = laneToggle ? !laneToggle.active : false

  const header = (
    <div className="flex items-center gap-2">
      {laneToggle && <LaneToggleButton toggle={laneToggle} />}
      {icon}
      <div className="min-w-0 leading-tight">
        <EditableName name={name} onRename={onRename} icon={icon} />
        {subtitle != null && (
          <div className="truncate font-mono text-[8px] text-muted-foreground">{subtitle}</div>
        )}
      </div>
    </div>
  )

  return (
    <TrackRow
      data-track-kind={kind}
      data-muted={!!muted}
      data-lane-off={laneOff || undefined}
      railColor={railColor}
      onRailColor={onRailColor}
      header={header}
      gutter={gutter}
      height={height}
      dragHandle={dragHandle}
      reorder={reorder}
      className={cn(className)}
    >
      <div className={cn(laneOff && 'opacity-40')}>
        {clips.map((clip) =>
          renderClip ? (
            <React.Fragment key={clip.id}>{renderClip(clip, viewport)}</React.Fragment>
          ) : (
            <Clip
              key={clip.id}
              clip={clip}
              viewport={viewport}
              onSelect={onSelectClip}
              onMove={onMoveClip}
              onTrim={onTrimClip}
            />
          ),
        )}
      </div>
    </TrackRow>
  )
}

/**
 * The track name — static text, or (when `onRename` is set) editable. On desktop, double-click edits
 * inline (Enter / blur commits the trimmed name; Escape cancels). On mobile — where an inline field in
 * the timeline gutter pops the native keyboard and breaks the layout — a single tap instead opens the
 * design-lib focused-field editor (a portalled overlay that names the field and gives Confirm / Cancel),
 * but only when a {@link FocusedFieldEditProvider} is mounted; otherwise it falls back to inline.
 * Intent only — the app persists.
 */
function EditableName({ name, onRename, icon }: { name: string; onRename?: (name: string) => void; icon?: React.ReactNode }) {
  const [editing, setEditing] = React.useState(false)
  const [draft, setDraft] = React.useState(name)
  const inputRef = React.useRef<HTMLInputElement>(null)
  // Tracks the edit session so `finish` runs exactly once: Enter calls it directly AND the ensuing
  // unmount fires onBlur → the second call no-ops. Escape marks 'cancel' so the blur reverts.
  const sessionRef = React.useRef<'idle' | 'editing' | 'cancel'>('idle')
  const isMobile = useIsMobileNav()
  const focusedEdit = useFocusedFieldEdit()
  const focusedAvailable = useFocusedFieldEditAvailable()
  // Route through the focused overlay only on mobile AND when a provider is present (else inline).
  const useFocusedEditor = isMobile && focusedAvailable

  React.useEffect(() => {
    if (editing) { inputRef.current?.focus(); inputRef.current?.select() }
  }, [editing])

  if (!onRename) return <div className="truncate">{name}</div>

  if (useFocusedEditor) {
    const openFocused = () =>
      focusedEdit.open({
        label: 'Track name',
        // Mirror what the user tapped — show the track's kind icon beside the field.
        icon,
        value: name,
        // Match the inline editor: commit the trimmed name, no-op if empty or unchanged.
        onSubmit: (next) => { const t = next.trim(); if (t && t !== name) onRename(t) },
      })
    return (
      <div
        className="cursor-text truncate"
        title="Tap to rename"
        role="button"
        tabIndex={0}
        onClick={openFocused}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openFocused() } }}
      >
        {name}
      </div>
    )
  }

  const begin = () => { setDraft(name); sessionRef.current = 'editing'; setEditing(true) }
  const finish = () => {
    if (sessionRef.current === 'idle') return // already finished (guards the unmount-blur re-entry)
    const cancelled = sessionRef.current === 'cancel'
    sessionRef.current = 'idle'
    setEditing(false)
    const next = draft.trim()
    if (!cancelled && next && next !== name) onRename(next)
    else setDraft(name)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={finish}
        onKeyDown={(e) => {
          // Keep typing (incl. space / delete) out of timeline keyboard shortcuts.
          e.stopPropagation()
          if (e.key === 'Enter') { e.preventDefault(); finish() }
          else if (e.key === 'Escape') { e.preventDefault(); sessionRef.current = 'cancel'; setEditing(false) }
        }}
        // Don't let the pointer bubble to timeline shortcuts / row drag.
        onPointerDown={(e) => e.stopPropagation()}
        // Opt back into text selection — the timeline marquee surface is select-none, but the rename
        // field must allow selecting/editing its text.
        className="w-full min-w-0 select-text rounded-sm border border-input bg-background px-1 text-xs outline-none focus-visible:ring-1 focus-visible:ring-highlight"
        aria-label="Track name"
      />
    )
  }

  return (
    <div className="cursor-text truncate" title="Double-click to rename" onDoubleClick={begin}>
      {name}
    </div>
  )
}
