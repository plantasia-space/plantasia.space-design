// Offline unit tests for the timeline kit's pure layer + a clock-integration smoke.
// Bundled with esbuild and run under node (see the package `test` script). Covers the
// time formatters and confirms the published clock API behaves the way the hooks rely
// on (snapshot / onTick / seek / loop) — without a React renderer.
import { formatTimecode, formatClock, formatBarBeat } from '../src/react/timeline/format';
import { makeTimelineViewport, TIMELINE_MIN_SPAN_PX } from '../src/react/timeline/components/timeline-viewport';
import { quantizeStepBeats, QUANTIZE_PRESETS, SNAP_PRESETS } from '../src/react/timeline/quantize';
import { reorderTargetIndex, reorderShift, moveItem } from '../src/react/timeline/reorder';
import { deriveTracks, groupElementsByTrack, flatPaintOrder, visualKindFor } from '../src/react/timeline/track-model';
import { subscribeBeatTimeline } from '../src/react/timeline/hooks/sync-fanout';
import { inSelection } from '../src/react/timeline/components/automation-lane';
import { decimatePeaks, buildPeakLevels, selectPeakLevel, peaksFromWaveformData } from '../src/react/timeline/peaks';
import { Transport, VirtualClockBackend } from 'entangled-worlds-orbiters-shared/clock';
import { MusicalProjection } from 'entangled-worlds-orbiters-shared/clock/musical';
import type { BeatTimeline } from 'entangled-worlds-orbiters-shared/clock/sync';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (cond) console.log('ok   -', msg);
  else {
    console.error('FAIL -', msg);
    failed++;
  }
}

// ── formatters ──────────────────────────────────────────────────────────────
assert(formatTimecode(0) === '00:00.00', 'timecode zero');
assert(formatTimecode(14.2) === '00:14.20', 'timecode 14.2 → 00:14.20');
assert(formatTimecode(75.5) === '01:15.50', 'timecode crosses a minute');
assert(formatTimecode(-3) === '-00:03.00', 'timecode negative sign');
assert(formatClock(52) === '00:52', 'clock 52 → 00:52');
assert(formatClock(605) === '10:05', 'clock 605 → 10:05');
assert(formatBarBeat(0, 0) === '1.1', 'barbeat is 1-indexed');
assert(formatBarBeat(4, 2) === '5.3', 'barbeat 4/2 → 5.3');
assert(formatBarBeat(0, 2.5833333) === '1.3', 'barbeat floors a fractional beat (no long decimal)');

// ── viewport geometry (rectFor is the one place span→px lives) ───────────────
{
  // zoom 10 px/s, panned so 2s sits at the left edge
  const vp = makeTimelineViewport({ pxPerSec: 10, originSec: 2, durationSec: 60 });
  assert(vp.secToPx(2) === 0, 'secToPx: origin maps to x=0');
  assert(vp.secToPx(5) === 30, 'secToPx: honors pan + zoom');
  assert(Math.abs(vp.pxToSec(30) - 5) < 1e-9, 'pxToSec inverts secToPx');
  assert(vp.durToPx(3) === 30, 'durToPx: duration → px (pan-independent)');

  const r = vp.rectFor(5, 9);
  assert(r.left === 30 && r.width === 40, 'rectFor: left from start, width from span');
  // a zero/near-zero span still renders a grabbable sliver at the default floor
  const z = vp.rectFor(5, 5);
  assert(z.width === TIMELINE_MIN_SPAN_PX, 'rectFor: zero span clamps to TIMELINE_MIN_SPAN_PX');
  // explicit wider floor (AudioClip) overrides the default
  assert(vp.rectFor(5, 5, 4).width === 4, 'rectFor: minPx override wins');
  // a span comfortably above the floor is unaffected by the clamp
  assert(vp.rectFor(5, 9, 4).width === 40, 'rectFor: clamp only raises, never shrinks');
}

// ── quantize grid (shared with the clock's launch-quantize) ──────────────────
{
  assert(QUANTIZE_PRESETS.length === 14, 'quantize: 14 presets (None + 4 bar + 9 note)');
  assert(QUANTIZE_PRESETS[0].id === 'none', 'quantize: first preset is None');
  assert(quantizeStepBeats('none', 4) === null, 'quantize: None → no step');
  // bar grids scale with the bar length (beats per bar)
  assert(quantizeStepBeats('1bar', 4) === 4, 'quantize: 1 bar @4/4 → 4 beats');
  assert(quantizeStepBeats('1bar', 3) === 3, 'quantize: 1 bar @3/4 → 3 beats');
  assert(quantizeStepBeats('2bar', 4) === 8, 'quantize: 2 bars @4/4 → 8 beats');
  // note grids are absolute (quarter note = 1 beat)
  assert(quantizeStepBeats('1/4', 4) === 1, 'quantize: 1/4 → 1 beat');
  assert(quantizeStepBeats('1/8', 4) === 0.5, 'quantize: 1/8 → 0.5 beat');
  assert(quantizeStepBeats('1/16', 4) === 0.25, 'quantize: 1/16 → 0.25 beat');
  assert(Math.abs((quantizeStepBeats('1/4T', 4) as number) - 2 / 3) < 1e-9, 'quantize: 1/4T → 2/3 beat');
  // snap vocabulary = adaptive Auto + the fixed grids; launch-quantize (QUANTIZE_PRESETS) has no Auto
  assert(SNAP_PRESETS.length === QUANTIZE_PRESETS.length + 1, 'snap: SNAP_PRESETS = QUANTIZE_PRESETS + Auto');
  assert(SNAP_PRESETS[0].id === 'auto', 'snap: Auto is first in SNAP_PRESETS');
  assert(!QUANTIZE_PRESETS.some((p) => p.id === 'auto'), 'snap: launch grid stays Auto-free');
  assert(quantizeStepBeats('auto', 4) === null, 'snap: auto has no fixed step (app resolves from zoom)');
}

// ── track reorder math (drag-to-reorder; useTrackReorder leans on this) ──────
{
  const H = 56; // uniform lane height
  // targetIndex: whole-lane steps from the drag distance, clamped to [0, count-1]
  assert(reorderTargetIndex(0, 0, H, 4) === 0, 'reorder: no movement stays put');
  assert(reorderTargetIndex(0, H * 2, H, 4) === 2, 'reorder: +2 rows down → index 2');
  assert(reorderTargetIndex(2, -H * 2, H, 4) === 0, 'reorder: -2 rows up → index 0');
  assert(reorderTargetIndex(0, H * 0.4, H, 4) === 0, 'reorder: <½ row rounds to no step');
  assert(reorderTargetIndex(0, H * 0.6, H, 4) === 1, 'reorder: >½ row rounds up a step');
  assert(reorderTargetIndex(3, H * 5, H, 4) === 3, 'reorder: clamps at the last index');
  assert(reorderTargetIndex(0, -H * 5, H, 4) === 0, 'reorder: clamps at the first index');
  assert(reorderTargetIndex(1, H * 2, 0, 4) === 1, 'reorder: zero rowHeight → no movement');

  // reorderShift: which neighbours part, and which way, to open the gap
  assert(reorderShift(0, 0, 2, H) === 0, 'reorder shift: the dragged lane itself never shifts');
  // drag DOWN 0→2: lanes 1 and 2 move UP by one row; lane 3 unaffected
  assert(reorderShift(1, 0, 2, H) === -H, 'reorder shift: lane between (down-drag) parts up');
  assert(reorderShift(2, 0, 2, H) === -H, 'reorder shift: drop-slot lane (down-drag) parts up');
  assert(reorderShift(3, 0, 2, H) === 0, 'reorder shift: lane past the drop stays put');
  // drag UP 3→1: lanes 1 and 2 move DOWN by one row; lane 0 unaffected
  assert(reorderShift(2, 3, 1, H) === H, 'reorder shift: lane between (up-drag) parts down');
  assert(reorderShift(1, 3, 1, H) === H, 'reorder shift: drop-slot lane (up-drag) parts down');
  assert(reorderShift(0, 3, 1, H) === 0, 'reorder shift: lane before the drop stays put');
  assert(reorderShift(1, 1, 1, H) === 0, 'reorder shift: a no-op drag shifts nothing');

  // moveItem: the app's commit — a new array with the item relocated
  assert(moveItem(['a', 'b', 'c', 'd'], 0, 2).join('') === 'bcad', 'moveItem: move down');
  assert(moveItem(['a', 'b', 'c', 'd'], 3, 1).join('') === 'adbc', 'moveItem: move up');
  assert(moveItem(['a', 'b', 'c'], 1, 1).join('') === 'abc', 'moveItem: no-op keeps order');
  {
    const src = ['a', 'b', 'c'];
    const out = moveItem(src, 0, 2);
    assert(src.join('') === 'abc' && out.join('') === 'bca', 'moveItem: does not mutate the input');
  }
}

// ── clock integration smoke (the contract the hooks lean on) ─────────────────
const backend = new VirtualClockBackend();
const t = new Transport(backend);

let ticks = 0;
let lastPos = -1;
const off = t.onTick((p) => {
  ticks++;
  lastPos = p;
});

assert(t.snapshot().playState === 'paused', 'transport starts paused');
assert(t.positionSec() === 0, 'transport starts at 0s');

t.seekSec(10);
assert(Math.abs(t.positionSec() - 10) < 1e-9, 'seekSec moves the position');

t.play();
assert(t.snapshot().playState === 'playing', 'play() flips snapshot to playing');
assert(t.playing === true, 'play() sets playing');

// advance the virtual backend and tick — onTick must fire with the new position
backend.advance(1); // deterministic: virtual audio time only moves when advanced
t.tick();
assert(ticks >= 1, 'onTick fired on tick()');
assert(lastPos >= 10, 'onTick reported a position at/after the seek');

t.setLoopSec({ startSec: 0, endSec: 4 });
assert(t.loopEnabled === true, 'setLoopSec enables looping');
t.setLoopSec(null);
assert(t.loopEnabled === false, 'clearing the loop disables looping');

t.pause();
assert(t.snapshot().playState === 'paused', 'pause() flips snapshot to paused');
off();

// ── musical projection (useMusicalPosition / useBeat lean on this) ───────────
const proj = new MusicalProjection({ tempoMap: [{ startSec: 0, bpm: 120 }] });
// 120 bpm → 2 beats/sec → at 1s we're at beat 2 (0-indexed total beats)
assert(Math.abs(proj.secondsToBeats(1) - 2) < 1e-9, 'projection: 1s @120bpm → 2 beats');
const mp = proj.musicalAt(1);
assert(typeof mp.bar === 'number' && typeof mp.beat === 'number', 'musicalAt returns bar/beat');

// ── sync fanout (multi-consumer onChange/onPeerTransport) ────────────────────
// Stub: the fanout only touches the two callback fields, so a minimal object suffices.
let appChanges = 0;
const bt = {
  onChange: () => {
    appChanges++;
  },
  onPeerTransport: null,
} as unknown as BeatTimeline;
const original = bt.onChange;

let a = 0;
let b = 0;
const offA = subscribeBeatTimeline(bt, () => { a++; }, () => {});
const offB = subscribeBeatTimeline(bt, () => { b++; }, () => {});

bt.onChange?.(); // wrapper fans out to BOTH consumers and the original app handler
assert(a === 1 && b === 1, 'fanout: both consumers receive onChange');
assert(appChanges === 1, 'fanout: pre-existing app handler still fires');

offA(); // dropping one consumer must not disturb the other
bt.onChange?.();
assert(a === 1 && b === 2, 'fanout: surviving consumer keeps firing after one unsubscribes');

offB(); // last consumer leaving restores the original handler
assert(bt.onChange === original, 'fanout: original handler restored when last consumer leaves');
bt.onChange?.();
assert(appChanges === 3 && a === 1 && b === 2, 'fanout: after teardown only the app handler runs');

{
  // A handler the app sets while a consumer is subscribed is newer than the one the fanout
  // captured: the last unsubscribe must leave it in place, not restore the stale original.
  const bt2 = { onChange: () => {}, onPeerTransport: null } as unknown as BeatTimeline;
  const off = subscribeBeatTimeline(bt2, () => {}, () => {});
  const newer = () => {};
  bt2.onChange = newer;
  off();
  assert(bt2.onChange === newer, 'fanout: a handler set after subscribing survives the last unsubscribe');
  assert(bt2.onPeerTransport === null, 'fanout: an untouched field is still restored');
}

// ── peaks: decimation + zoom pyramid (the Peaks.js stand-in) ─────────────────
{
  const ramp = Array.from({ length: 100 }, (_, i) => i / 99); // 0 → 1

  // never up-samples / returns the input when target ≥ length
  assert(decimatePeaks(ramp, 200) === ramp, 'decimate: target ≥ length returns input unchanged');
  assert(decimatePeaks(ramp, 0).length === ramp.length, 'decimate: bogus target falls back to input');
  assert(decimatePeaks([], 8).length === 0, 'decimate: empty stays empty');

  const d = decimatePeaks(ramp, 10);
  assert(d.length === 10, 'decimate: hits the requested column count');
  assert(d[d.length - 1] === 1, 'decimate: max-pool keeps the peak (last bin holds 1.0)');
  for (let i = 1; i < d.length; i++) assert(d[i] >= d[i - 1], 'decimate: monotonic ramp stays monotonic');

  // max-pool preserves a lone transient that averaging would smear away
  const spike = new Array(64).fill(0.1); spike[33] = 1;
  assert(Math.max(...decimatePeaks(spike, 8)) === 1, 'decimate: a single transient survives down-sampling');

  // pyramid: finest first, geometrically coarser, stops at minCols
  const { levels } = buildPeakLevels(ramp, { count: 5, factor: 2, minCols: 8 });
  assert(levels[0] === ramp, 'pyramid: level 0 is the full array');
  assert(levels.length === 4 && levels[3].length >= 8, 'pyramid: stops before dropping under minCols');
  for (let i = 1; i < levels.length; i++) assert(levels[i].length < levels[i - 1].length, 'pyramid: each level is coarser');

  // selection: coarsest level still ≥ the requested width, else the finest
  const pyr = buildPeakLevels(ramp, { count: 4, factor: 2, minCols: 4 }); // [100,50,25,12]
  assert(selectPeakLevel(pyr, 30).length === 50, 'select: picks the coarsest level ≥ target width');
  assert(selectPeakLevel(pyr, 100).length === 100, 'select: exact width still satisfied by full level');
  assert(selectPeakLevel(pyr, 5000) === pyr.levels[0], 'select: target beyond the source falls back to finest');

  // audiowaveform / Peaks.js v2 JSON → normalized peaks (the real-data bridge)
  const wf = peaksFromWaveformData({ bits: 8, data: [0, 64, -128, 10, -32, 127, 0, 0] });
  assert(wf.length === 4, 'waveformData: two values per column → half-length output');
  assert(wf[0] === 0.5, 'waveformData: column takes |max| (64/128)');
  assert(wf[1] === 1, 'waveformData: column takes the louder of |min|,|max| (|-128|/128) and clamps');
  assert(wf[2] === 127 / 128, 'waveformData: 8-bit normalizes against 128');
  assert(wf[3] === 0, 'waveformData: silence stays 0');
  assert(peaksFromWaveformData({ bits: 16, data: [16384, 0] })[0] === 0.5, 'waveformData: 16-bit normalizes against 32768');
}

// ── track-model: stored tracks, grouping, z = track order ────────────────────
{
  const b = (id: string, type: string, startSec: number, durationSec: number) => ({ id, type, startSec, durationSec });
  assert(visualKindFor({ id: 'x', type: 'cameraMove' }) === 'world', 'kind: cameraMove → world');

  // deriveTracks reproduces the legacy kind+overlap packing
  const noOverlap = deriveTracks({ blocks: [b('t1', 'text', 0, 1), b('t2', 'text', 2, 1)], orderedLayerIds: ['t1', 't2'] });
  assert(noOverlap.tracks.length === 1, 'derive: non-overlapping same-kind blocks share one lane');
  assert(noOverlap.trackIdByElement.t1 === noOverlap.trackIdByElement.t2, 'derive: both on the same trackId');

  const overlap = deriveTracks({ blocks: [b('t1', 'text', 0, 2), b('t2', 'text', 1, 2)], orderedLayerIds: ['t1', 't2'] });
  assert(overlap.tracks.length === 2, 'derive: overlapping same-kind blocks split onto two lanes');

  const kinds = deriveTracks({ blocks: [b('s1', 'shape', 0, 1), b('t1', 'text', 0, 1)], orderedLayerIds: ['t1', 's1'] });
  assert(kinds.tracks.map((t) => t.kind).join(',') === 'text,shape', 'derive: track order seeded from z-stack (top-first)');

  // groupElementsByTrack: stored membership wins, empty tracks kept, overlap allowed
  const tracks = [{ id: 'visual-text-1', kind: 'text' }, { id: 'visual-text-2', kind: 'text' }];
  const lanes = groupElementsByTrack({ blocks: [b('a', 'text', 0, 2), b('z', 'text', 1, 2)], tracks, trackIdByElement: { a: 'visual-text-1', z: 'visual-text-1' } });
  assert(lanes.length === 2, 'group: empty track is kept (no auto-removal)');
  assert(lanes[0].layerIds.join(',') === 'a,z', 'group: overlapping blocks allowed on one track (no re-split)');

  // flatPaintOrder: track order primary, intra order secondary
  const flat = flatPaintOrder({ tracks: [{ id: 'top', kind: 'text' }, { id: 'bot', kind: 'shape' }], trackIdByElement: { a: 'top', b: 'top', c: 'bot' }, intraOrderIds: ['b', 'a', 'c'] });
  assert(flat.join(',') === 'b,a,c', 'paint: track order first, then intra-track z-stack');
}

// ── envelope selection ──────────────────────────────────────────────────────
{
  const linked = { keyframes: [], shape: 'line' as const, linked: true }
  const own = { keyframes: [], shape: 'line' as const, linked: false, lengthBeats: 6 }
  assert(inSelection(linked, { from: 2, to: 4 }, 3) && !inSelection(linked, { from: 2, to: 4 }, 5), 'a linked lane: its points in the selected beats')
  assert(inSelection(own, { from: 7, to: 9 }, 2), 'its own length: a point at 2 is selected by its repeat at 8')
  assert(!inSelection(own, { from: 7, to: 9 }, 4), 'its own length: a point at 4 repeats at 10, outside 7 – 9')
}

if (failed) {
  console.error(`\n${failed} timeline assertion(s) failed`);
  process.exit(1);
}
console.log('\nAll timeline assertions passed ✓');
