import * as React from 'react'
import { Magnet, Repeat, Volume2, VolumeX, Eye, EyeOff, Power, Moon, CloudSun, Camera, Sun } from 'lucide-react'
import {
  Button,
  Switch,
  TransportButton,
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuLabel,
  ContextMenuRadioGroup,
  ContextMenuRadioItem,
  ContextMenuSeparator,
} from 'plantasia.space-design/react'
import { QUANTIZE_PRESETS } from 'plantasia.space-design/react/timeline'
import {
  useTransport,
  useTimelineWheel,
  useTrackReorder,
  MusicalReadout,
  TimelineViewport,
  TransportBar,
  TimelineRuler,
  TimelineGrid,
  Playhead,
  LoopRegion,
  Segment,
  TimelineMarquee,
  QuantizeSelect,
  QuantizeMenu,
  quantizeStepBeats,
  type QuantizeGridId,
  ZoomControl,
  moveItem,
  TrackGroup,
  AudioTrack,
  VideoTrack,
  ImageTrack,
  ShapeTrack,
  ClipTrack,
  CurveTrack,
  TIMELINE_GUTTER,
  type ClipSpec,
  type LaneToggle,
  type TimelineScale,
} from 'plantasia.space-design/react/timeline'

import type { StudioClock } from '../clock/use-studio-clock'
import { scheduleMetronome } from './metronome'
import { SyncToggles } from './SyncToggles'
import { MeasurementPanel } from './MeasurementPanel'
import {
  DURATION_SEC,
  audioClips,
  videoClips,
  imageClips,
  shapeClips,
  worldSummary,
  worldMoonClips,
  worldSkyClips,
  worldCameraCurve,
  worldLightCurve,
  captureLanes,
} from './demo-data'

export type StudioVariant = 'audio-only' | 'mixed'

export interface StudioTimelineProps {
  clock: StudioClock
  variant: StudioVariant
  beatsPerBar?: number
}

/** A reorderable lane group: holds display order + the kit's reorder gesture for `rowProps(i)`. */
function useReorderable<T extends string>(initial: T[], rowHeight = 56) {
  const [order, setOrder] = React.useState<T[]>(initial)
  const reorder = useTrackReorder({
    count: order.length,
    rowHeight,
    onReorder: (from, to) => setOrder((prev) => moveItem(prev, from, to)),
  })
  return { order, reorder }
}

/**
 * StudioTimeline — the timeline kit's proving-ground composition, built to the Studio Timeline v2 design.
 * One {@link TimelineViewport} shares the sec↔px scale; a {@link TransportBar} + {@link ZoomControl}
 * drive transport and zoom; the metronome sounds real audio; and the lanes are composed from ONLY the
 * modules each variant needs (audio-only vs. mixed) — the composability proof.
 */
export function StudioTimeline({ clock, variant, beatsPerBar = 4 }: StudioTimelineProps) {
  const controller = useTransport(clock.transport)

  const [pxPerSec, setPxPerSec] = React.useState(23)
  // The DOCUMENT lives app-side: the kit emits move/trim intent, we commit here (ADR-003).
  const [audioState, setAudioState] = React.useState(audioClips)
  const [videoState, setVideoState] = React.useState(videoClips)
  const [imageState, setImageState] = React.useState(imageClips)
  const [shapeState, setShapeState] = React.useState(shapeClips)
  // Three reorderable lane groups — drag a lane's grip to reorder. The kit emits onReorder(from, to);
  // useReorderable commits the array move here (ADR-003).
  const visual = useReorderable<'video' | 'image' | 'shape'>(['video', 'image', 'shape'])
  const world = useReorderable<'camera' | 'moon' | 'sky' | 'light'>(['camera', 'moon', 'sky', 'light'])
  const capture = useReorderable(captureLanes.map((l) => l.id))
  const [selected, setSelected] = React.useState<Set<string>>(new Set(['v2']))
  const [metronomeOn, setMetronomeOn] = React.useState(true)
  const [muted, setMuted] = React.useState(false)
  const [mutedTracks, setMutedTracks] = React.useState<Set<string>>(new Set())
  // Per-lane enable/disable for the non-audio gutter toggles (eye = visual/world visibility,
  // power = capture bypass). One id-keyed set; a lane is ON unless its id is in here.
  const [disabledLanes, setDisabledLanes] = React.useState<Set<string>>(new Set())
  const [worldCollapsed, setWorldCollapsed] = React.useState(false)
  const [seg, setSeg] = React.useState({ inSec: 3, outSec: 29 })
  // Two SEPARATE uses of the same grid vocabulary, deliberately NOT mixed (an easy trap to fall into):
  //  • editGrid  — an EDIT preference: where dragged blocks/loops SIT. 'none' = off. Set via the
  //    right-click / long-press menu on the timeline grid.
  //  • launchGrid — a PLAY control: WHEN a real-time launch fires (launch-quantize). Lives
  //    with the transport controls. (In Orbiters this drives setLaunchGridBeats; here it's the demo
  //    surface for the split — the launch-apply is orbiters-side work.)
  const [editGrid, setEditGrid] = React.useState<QuantizeGridId>('1/4')
  const [launchGrid, setLaunchGrid] = React.useState<QuantizeGridId>('1bar')

  // Master mute actually silences the audio output (the metronome) via the backend's master gain.
  React.useEffect(() => {
    clock.backend.setVolume(muted ? 0 : 0.9)
  }, [clock, muted])

  // Resume the AudioContext on the first interaction with the studio (browser autoplay policy),
  // so the transport buttons (library TransportBar) just work without a separate Play affordance.
  const resumedRef = React.useRef(false)
  const ensureResumed = () => {
    if (resumedRef.current) return
    resumedRef.current = true
    void clock.resume()
  }
  const toggleTrackMute = (id: string) =>
    setMutedTracks((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  const toggleLane = (id: string) =>
    setDisabledLanes((prev) => {
      const next = new Set(prev)
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })
  // Kind-appropriate gutter toggles: speaker is for audio only. Visual + world lanes show/hide
  // (eye); capture/automation lanes bypass (power). Each dims its lane when off.
  const eyeToggle = (id: string): LaneToggle => ({
    active: !disabledLanes.has(id),
    onToggle: () => toggleLane(id),
    iconOn: <Eye className="size-3.5" />,
    iconOff: <EyeOff className="size-3.5" />,
    label: ['Hide track', 'Show track'],
  })
  const powerToggle = (id: string): LaneToggle => ({
    active: !disabledLanes.has(id),
    onToggle: () => toggleLane(id),
    iconOn: <Power className="size-3.5" />,
    iconOff: <Power className="size-3.5 opacity-40" />,
    label: ['Bypass automation', 'Enable automation'],
  })

  const scale = React.useMemo<TimelineScale>(
    () => ({ pxPerSec, originSec: 0, durationSec: DURATION_SEC }),
    [pxPerSec],
  )
  const laneWidth = pxPerSec * DURATION_SEC

  // Wheel zoom (centered on the cursor) + shift-wheel pan. This demo pans by native scroll
  // and keeps originSec=0, so re-anchoring = adjusting scrollLeft after the lane width grows.
  const ZOOM_MIN = 8
  const ZOOM_MAX = 64
  const scrollRef = React.useRef<HTMLDivElement>(null)
  const pendingAnchor = React.useRef<{ anchorSec: number; cursorX: number } | null>(null)
  useTimelineWheel({
    targetRef: scrollRef,
    pxPerSec,
    min: ZOOM_MIN,
    max: ZOOM_MAX,
    onZoom: (next, pointer) => {
      const el = scrollRef.current
      if (!el) return
      const cursorX = pointer.clientX - el.getBoundingClientRect().left // px from the scroll viewport's left
      const anchorSec = (el.scrollLeft + cursorX - TIMELINE_GUTTER) / pxPerSec
      pendingAnchor.current = { anchorSec, cursorX }
      setPxPerSec(next)
    },
    onPan: (deltaPx) => {
      const el = scrollRef.current
      if (el) el.scrollLeft += deltaPx
    },
  })
  // After the width re-lays-out at the new zoom, put the anchored time back under the cursor.
  React.useLayoutEffect(() => {
    const pend = pendingAnchor.current
    const el = scrollRef.current
    if (!pend || !el) return
    el.scrollLeft = pend.anchorSec * pxPerSec - (pend.cursorX - TIMELINE_GUTTER)
    pendingAnchor.current = null
  }, [pxPerSec])

  React.useEffect(() => {
    if (!metronomeOn) return
    const totalBeats = Math.ceil(clock.projection.secondsToBeats(DURATION_SEC))
    return scheduleMetronome(clock.transport, clock.projection, { totalBeats, accentEvery: beatsPerBar })
  }, [clock, metronomeOn, beatsPerBar])

  const onSelect = (id: string, additive: boolean) =>
    setSelected((prev) => {
      const next = additive ? new Set(prev) : new Set<string>()
      next.has(id) ? next.delete(id) : next.add(id)
      return next
    })

  const withSel = <T extends ClipSpec>(clips: T[]): T[] => clips.map((c) => ({ ...c, selected: selected.has(c.id) }))

  // Marquee → commit a selection set: replace (or union when additive/shift); empty click clears.
  const marqueeProps = {
    onSelect: (ids: string[], additive: boolean) =>
      setSelected((prev) => (additive ? new Set([...prev, ...ids]) : new Set(ids))),
    onClearSelect: (additive: boolean) => {
      if (!additive) setSelected(new Set())
    },
  }
  const muteProps = (id: string) => ({ muted: mutedTracks.has(id), onMuteToggle: () => toggleTrackMute(id) })

  // App-owned commit rules: keep blocks inside the project and ≥ a minimum length.
  const MIN_LEN = 0.5

  // Quantize: resolve the grid to a beat step and snap a proposed time to it (app commits
  // the snap — the kit only emits raw proposed seconds, ADR-003). bpm/meter are fixed here.
  const barBeats = React.useMemo(() => clock.projection.barBeatToBeats(1, 0), [clock])
  const oneBarSec = React.useMemo(() => clock.projection.beatsToSeconds(barBeats), [clock, barBeats])
  const bpm = React.useMemo(() => Math.round(clock.projection.secondsToBeats(60)), [clock])
  const snapSec = React.useCallback(
    (sec: number) => {
      const step = quantizeStepBeats(editGrid, barBeats) // null when editGrid === 'none' (off)
      if (!step) return sec
      const beats = clock.projection.secondsToBeats(sec)
      return clock.projection.beatsToSeconds(Math.round(beats / step) * step)
    },
    [editGrid, barBeats, clock],
  )
  const editProps = <T extends ClipSpec>(setClips: React.Dispatch<React.SetStateAction<T[]>>) => ({
    onMoveClip: (id: string, next: { startSec: number; endSec: number }) =>
      setClips((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c
          const dur = next.endSec - next.startSec
          const startSec = Math.max(0, Math.min(snapSec(next.startSec), DURATION_SEC - dur))
          return { ...c, startSec, endSec: startSec + dur }
        }),
      ),
    onTrimClip: (id: string, edge: 'start' | 'end', sec: number) =>
      setClips((prev) =>
        prev.map((c) => {
          if (c.id !== id) return c
          return edge === 'start'
            ? { ...c, startSec: Math.max(0, Math.min(snapSec(sec), c.endSec - MIN_LEN)) }
            : { ...c, endSec: Math.min(DURATION_SEC, Math.max(snapSec(sec), c.startSec + MIN_LEN)) }
        }),
      ),
  })

  // The export Segment commits the same way (one range; In/Out clamped to project + min).
  const segmentEdit = {
    onMove: (next: { inSec: number; outSec: number }) =>
      setSeg(() => {
        const dur = next.outSec - next.inSec
        const inSec = Math.max(0, Math.min(snapSec(next.inSec), DURATION_SEC - dur))
        return { inSec, outSec: inSec + dur }
      }),
    onTrim: (edge: 'in' | 'out', sec: number) =>
      setSeg((prev) =>
        edge === 'in'
          ? { ...prev, inSec: Math.max(0, Math.min(snapSec(sec), prev.outSec - MIN_LEN)) }
          : { ...prev, outSec: Math.min(DURATION_SEC, Math.max(snapSec(sec), prev.inSec + MIN_LEN)) },
      ),
  }

  // The loop commits to the CLOCK (not the document): clamp each edge to the project and
  // keep a minimum length, then setLoopSec. Double-click clears it.
  const clampLoop = (l: { startSec: number; endSec: number }) => {
    const startSec = Math.max(0, Math.min(snapSec(l.startSec), DURATION_SEC - MIN_LEN))
    const endSec = Math.min(DURATION_SEC, Math.max(snapSec(l.endSec), startSec + MIN_LEN))
    return { startSec, endSec }
  }
  const loopEdit = {
    onChange: (l: { startSec: number; endSec: number }) => controller.setLoopSec(clampLoop(l)),
    onClear: () => controller.setLoopSec(null),
  }
  // IN/OUT set the loop edge at the current playhead (snapped) — keep or seed the other edge.
  const setLoopEdge = (edge: 'in' | 'out') => {
    const pos = clock.transport.positionSec()
    const cur = controller.loop
    const next =
      edge === 'in'
        ? { startSec: pos, endSec: cur ? cur.endSec : pos + oneBarSec }
        : { startSec: cur ? cur.startSec : Math.max(0, pos - oneBarSec), endSec: pos }
    controller.setLoopSec(clampLoop(next))
  }

  const secToPx = (s: number) => s * pxPerSec // origin 0; matches the viewport
  const editGridLabel = editGrid === 'none' ? 'Off' : QUANTIZE_PRESETS.find((p) => p.id === editGrid)?.label ?? editGrid

  return (
    <div className="studio" onPointerDownCapture={ensureResumed}>
      {/* top bar — split into PLAY (real-time) and EDIT clusters so the two never read as one */}
      <div className="studio__topbar">
        {/* ── PLAY · real-time / performance ── */}
        <div className="studio__cluster studio__cluster--play" data-mode="play">
          <span className="studio__cluster-label">play</span>
          <TransportBar controller={controller} durationSec={DURATION_SEC} showReadout showLoop={false} />
          <TransportButton
            kind="toggle"
            pressed={muted}
            onPressedChange={setMuted}
            aria-label={muted ? 'Unmute' : 'Mute'}
            title="Master mute"
          >
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </TransportButton>
          <MusicalReadout transport={clock.transport} projection={clock.projection} className="studio__barbeat" />
          <span className="studio__bpm" title="Tempo">{bpm} BPM</span>
          {/* Launch quantize — the REAL-TIME trigger grid (next launch snaps to it). */}
          <label className="studio__field" title="Launch quantize — the next launch snaps to this grid">
            <span className="studio__field-label">Launch</span>
            <QuantizeSelect value={launchGrid} onValueChange={setLaunchGrid} aria-label="Launch quantize grid" />
          </label>
          <SyncToggles clock={clock} />
          <label className="studio__metro">
            <Switch checked={metronomeOn} onCheckedChange={setMetronomeOn} />
            metronome
          </label>
        </div>

        {/* ── LOOP · part play, part edit — its own small unit (toggle + In/Out) ── */}
        <div className="studio__cluster studio__cluster--loop" data-mode="loop">
          <span className="studio__cluster-label">loop</span>
          <TransportButton
            kind="toggle"
            pressed={!!controller.loop}
            onPressedChange={(on) => controller.setLoopSec(on ? clampLoop({ startSec: 8, endSec: 20 }) : null)}
            aria-label={controller.loop ? 'Clear loop' : 'Set loop'}
            title="Loop on/off (drag the band to move/resize · double-click to clear · drag the ruler to draw)"
          >
            <Repeat className="size-4" />
          </TransportButton>
          <Button size="sm" variant="outline" onClick={() => setLoopEdge('in')} title="Set loop In at the playhead">IN</Button>
          <Button size="sm" variant="outline" onClick={() => setLoopEdge('out')} title="Set loop Out at the playhead">OUT</Button>
        </div>

        <div className="studio__spacer" />

        {/* ── EDIT · arranging / editing ── */}
        <div className="studio__cluster studio__cluster--edit" data-mode="edit">
          <span className="studio__cluster-label">edit</span>
          {/* Snap: a magnet button — shows the current grid AND opens the options on tap
              (mobile-friendly); right-click / long-press on the timeline does the same. */}
          <QuantizeMenu
            value={editGrid}
            onValueChange={setEditGrid}
            icon={<Magnet className="size-3.5" />}
            heading="Snap to grid (editing)"
            noneLabel="Off"
            aria-label={`Snap to grid — ${editGridLabel}`}
          />
          <ZoomControl
            value={pxPerSec}
            min={ZOOM_MIN}
            max={ZOOM_MAX}
            // Clear any pending wheel re-anchor so a slider/fit zoom isn't snapped to an old cursor.
            onChange={(v) => {
              pendingAnchor.current = null
              setPxPerSec(v)
            }}
            onFit={() => {
              pendingAnchor.current = null
              setPxPerSec(Math.max(ZOOM_MIN, Math.round(760 / DURATION_SEC)))
            }}
          />
        </div>
      </div>

      {/* the timeline — right-click / long-press opens the EDIT snap menu (ContextMenu) */}
      <ContextMenu>
        <ContextMenuTrigger asChild>
        <div className="studio__scroll" ref={scrollRef}>
        <TimelineViewport scale={scale} style={{ width: TIMELINE_GUTTER + laneWidth }}>
          {/* ruler */}
          <div className="studio__row">
            <div className="studio__gutter studio__gutter--ruler">time</div>
            <div className="studio__lane">
              <TimelineRuler
                intervalSec={5}
                onSeek={(s) => controller.seekSec(s)}
                onLoopDraw={(l) => controller.setLoopSec(clampLoop(l))}
              />
            </div>
          </div>

          {/* segment export row */}
          <div className="studio__row studio__row--seg">
            <div className="studio__gutter studio__gutter--seg">
              <span className="studio__seg-label">Segment</span>
              <span>exports</span>
            </div>
            <div className="studio__lane studio__lane--seg">
              <Segment inSec={seg.inSec} outSec={seg.outSec} {...segmentEdit} />
            </div>
          </div>

          {/* overlay: grid + dim-outside-segment + loop + playhead, spanning the lanes */}
          <div className="studio__overlay" style={{ left: TIMELINE_GUTTER }}>
            <TimelineGrid projection={clock.projection} gridBeats={1} />
            <div className="studio__dim" style={{ left: 0, width: secToPx(seg.inSec) }} />
            <div className="studio__dim" style={{ left: secToPx(seg.outSec), right: 0 }} />
            {controller.loop && <LoopRegion loop={controller.loop} {...loopEdit} />}
            {/* Drag the playhead knob to scrub (free seek — not snapped; that's a PLAY action). */}
            <Playhead transport={clock.transport} onScrub={(sec) => controller.seekSec(Math.max(0, Math.min(DURATION_SEC, sec)))} />
          </div>

          {/* tracks (wrapped in the marquee select layer) */}
          <TimelineMarquee {...marqueeProps}>
          {variant === 'audio-only' ? (
            <TrackGroup label="AUDIO" meta="1 track">
              <AudioTrack name="Source · stem" subtitle="audio clip" clips={withSel(audioState)} onSelectClip={onSelect} {...editProps(setAudioState)} {...muteProps('audio')} />
            </TrackGroup>
          ) : (
            <>
              <TrackGroup label="AUDIO" meta="1 track">
                <AudioTrack name="Source · stem" subtitle="audio clip" clips={withSel(audioState)} onSelectClip={onSelect} {...editProps(setAudioState)} {...muteProps('audio')} />
              </TrackGroup>
              {/* VISUAL — visual layers. Show/hide is an EYE (not a speaker): these are images,
                  not audio sources. Drag a grip to reorder the z-order. */}
              <TrackGroup label="VISUAL" meta="3 layers · drag ⠿ to reorder">
                {visual.order.map((kind, i) => {
                  const reorder = visual.reorder.rowProps(i)
                  if (kind === 'video')
                    return <VideoTrack key="video" name="Video" reorder={reorder} toggle={eyeToggle('video')} clips={withSel(videoState)} onSelectClip={onSelect} {...editProps(setVideoState)} />
                  if (kind === 'image')
                    return <ImageTrack key="image" name="Image" reorder={reorder} toggle={eyeToggle('image')} clips={withSel(imageState)} onSelectClip={onSelect} {...editProps(setImageState)} />
                  return <ShapeTrack key="shape" name="Shape" reorder={reorder} toggle={eyeToggle('shape')} clips={withSel(shapeState)} onSelectClip={onSelect} {...editProps(setShapeState)} />
                })}
              </TrackGroup>
              {/* WORLD — the scene's moves over time: region lanes (moon/sky) + automation lanes
                  (camera dolly, light). Multiple lanes, reorderable, each with a show/hide eye. */}
              <TrackGroup
                label="WORLD"
                meta={worldCollapsed ? `collapsed · ${world.order.length}` : `${world.order.length} moves · drag ⠿ to reorder`}
                collapsed={worldCollapsed}
                onToggle={setWorldCollapsed}
                laneSummary={
                  <div className="studio__world-summary">
                    {worldSummary.map((b, i) => (
                      <span
                        key={i}
                        className="studio__world-block"
                        style={{ left: secToPx(b.startSec), width: secToPx(b.endSec - b.startSec) }}
                      />
                    ))}
                    <span className="studio__world-label" style={{ left: secToPx(worldSummary[0].startSec) + 6 }}>
                      {world.order.length} world moves merged
                    </span>
                  </div>
                }
              >
                {world.order.map((id, i) => {
                  const reorder = world.reorder.rowProps(i)
                  if (id === 'camera')
                    return <CurveTrack key="camera" kind="world" name="Camera" subtitle="dolly" height={56} icon={<Camera className="size-4 flex-none text-primary" />} keyframes={worldCameraCurve.keyframes} reorder={reorder} toggle={eyeToggle('camera')} />
                  if (id === 'moon')
                    return <ClipTrack key="moon" kind="world" name="Moon" subtitle="phase" height={56} icon={<Moon className="size-4 flex-none text-primary" />} clips={withSel(worldMoonClips)} onSelectClip={onSelect} reorder={reorder} toggle={eyeToggle('moon')} />
                  if (id === 'sky')
                    return <ClipTrack key="sky" kind="world" name="Sky" subtitle="gradient" height={56} icon={<CloudSun className="size-4 flex-none text-primary" />} clips={withSel(worldSkyClips)} onSelectClip={onSelect} reorder={reorder} toggle={eyeToggle('sky')} />
                  return <CurveTrack key="light" kind="world" name="Light" subtitle="intensity" height={56} icon={<Sun className="size-4 flex-none text-primary" />} keyframes={worldLightCurve.keyframes} strokeClassName={worldLightCurve.strokeClassName} reorder={reorder} toggle={eyeToggle('light')} />
                })}
              </TrackGroup>
              {/* CAPTURE — recorded automation, one lane per parameter. Reorderable; each lane
                  has a bypass (power) toggle. */}
              <TrackGroup label="CAPTURE" meta={`${capture.order.length} params · drag ⠿ to reorder`}>
                {capture.order.map((id, i) => {
                  const lane = captureLanes.find((l) => l.id === id)!
                  return (
                    <CurveTrack
                      key={id}
                      name={lane.name}
                      subtitle="automation"
                      height={56}
                      keyframes={lane.curve.keyframes}
                      strokeClassName={lane.curve.strokeClassName}
                      reorder={capture.reorder.rowProps(i)}
                      toggle={powerToggle(id)}
                    />
                  )
                })}
              </TrackGroup>
            </>
          )}
          </TimelineMarquee>
        </TimelineViewport>
        </div>
        </ContextMenuTrigger>
        <ContextMenuContent className="w-40">
          <ContextMenuLabel>Snap to grid (editing)</ContextMenuLabel>
          <ContextMenuSeparator />
          <ContextMenuRadioGroup value={editGrid} onValueChange={(v) => setEditGrid(v as QuantizeGridId)}>
            {QUANTIZE_PRESETS.map((p) => (
              <ContextMenuRadioItem key={p.id} value={p.id} className="text-xs">
                {p.id === 'none' ? 'Off' : p.label}
              </ContextMenuRadioItem>
            ))}
          </ContextMenuRadioGroup>
        </ContextMenuContent>
      </ContextMenu>

      <MeasurementPanel clock={clock} />
    </div>
  )
}
