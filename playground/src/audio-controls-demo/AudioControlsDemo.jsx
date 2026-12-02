import { useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import {
  ArrowRange,
  Keys,
  Knob,
  Multislider,
  noteName,
  rangeTag,
} from '../../../src/react/arrow/index.ts';
import { DRAWER_MAX_HEIGHT, DRAWER_MIN_HEIGHT, DRAWER_STOPS, Envelope, ModuleChain, ModuleChainAdd, ModuleControlBadge, ModuleMeter, ModulePanel, ModuleScreen, OrbitOverview, RoutingDiagram, RoutingPartCard, RoutingPreset, SystemDiagram, formatCurve, routingSummary } from '../../../src/react/module-components/index.ts';
import { Button } from '../../../src/react/index.ts';
import { Icon } from '../../../src/react/icons/index.ts';
import { NumericKeyboardProvider } from '../../../src/react/numeric-keyboard/index.ts';

const cap = { font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)', textAlign: 'center' };
const row = { display: 'flex', flexWrap: 'wrap', gap: 28, alignItems: 'flex-start' };
const cell = { display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, minWidth: 96 };
const h = { font: '600 0.8rem var(--font-sans)', margin: '0 0 0.5rem' };

const MINOR = [0, 2, 3, 5, 7, 8, 10];
const DIVISIONS = ['1/1', '1/2', '1/4', '1/8', '1/16', '1/32'];

export function KeysDemo() {
  const [last, setLast] = useState('play a key');
  const [octave, setOctave] = useState(3);
  const [opts, setOpts] = useState({ computerKeys: true, wheels: false, scale: false, midiInput: false, fill: false });
  const [gate, setGate] = useState('live');
  const toggle = (k) => setOpts((o) => ({ ...o, [k]: !o[k] }));
  const gates = { readOnly: gate === 'readOnly', disabled: gate === 'disabled', locked: gate === 'locked' };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
        {Object.keys(opts).map((k) => (
          <label key={k} style={{ ...cap, display: 'flex', gap: 4, alignItems: 'center' }}>
            <input type="checkbox" checked={opts[k]} onChange={() => toggle(k)} /> {k === 'fill' ? 'fit="fill"' : k}
          </label>
        ))}
        <select value={gate} onChange={(e) => setGate(e.target.value)} style={{ font: '0.7rem var(--font-mono)' }}>
          {['live', 'readOnly', 'disabled', 'locked'].map((g) => <option key={g}>{g}</option>)}
        </select>
        <span style={{ ...cap, marginLeft: 'auto' }}>{last}</span>
      </div>
      <Keys
        octave={octave}
        onOctaveChange={setOctave}
        computerKeys={opts.computerKeys}
        wheels={opts.wheels}
        midiInput={opts.midiInput}
        fit={opts.fill ? 'fill' : 'range'}
        scale={opts.scale ? { root: 9, intervals: MINOR } : null}
        onNoteOn={(n, v, s) => setLast(`note on ${noteName(n)} · ${v} · ${s}`)}
        onNoteOff={(n, _v, s) => setLast(`note off ${noteName(n)} · ${s}`)}
        {...gates}
      />
      <div style={row}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={cap}>inside a module · keyWidth 14 · 64px</span>
          <Keys keyWidth={14} octaveControls={false} className="h-16" style={{ width: 230 }} />
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, width: 360 }}>
          <span style={cap}>mobile · 1 octave · stretch · 120px</span>
          <Keys range={13} keyWidth="stretch" octaveControls={false} className="h-[120px]" />
        </div>
      </div>
    </div>
  );
}

export function KnobLooksDemo() {
  const [v, setV] = useState({ oct: 2, steps: 5, div: 3, pan: -18, gate: 62, cut: 800 });
  const set = (k) => (x) => setV((s) => ({ ...s, [k]: x }));
  const knobs = [
    { k: 'oct', label: 'Octaves', note: 'steps · 4', props: { min: 1, max: 4, step: 1, steps: true } },
    { k: 'steps', label: 'Steps', note: 'steps · 8', props: { min: 1, max: 8, step: 1, steps: true } },
    { k: 'div', label: 'Division', note: 'sweep 300 · labels', props: { min: 0, max: 5, step: 1, steps: true, sweep: 300, stepLabels: DIVISIONS } },
    { k: 'pan', label: 'Pan', note: 'centre origin', props: { min: -50, max: 50, step: 1, origin: 'center', format: (x) => (x === 0 ? 'C' : `${x < 0 ? 'L' : 'R'}${Math.abs(x)}`) } },
    { k: 'gate', label: 'Gate', note: 'continuous', props: { min: 0, max: 100, step: 0.1, format: (x) => `${Math.round(x)}%` } },
    { k: 'cut', label: 'Cutoff', note: 'exponent 3', props: { min: 20, max: 20000, step: 1, exponent: 3, format: (x) => `${Math.round(x)} Hz` } },
  ];
  return (
    <div style={row}>
      <div style={cell}>
        <Knob defaultValue={40} min={-180} max={180} className="size-16" showLabel format={(x) => `${Math.round(x)}°`} />
        <span style={{ ...cap, marginTop: 14 }}>navigation · rose · 360°</span>
      </div>
      {knobs.map(({ k, label, note, props }) => (
        <div key={k} style={cell}>
          <Knob rose={false} value={v[k]} onValueChange={set(k)} className="size-16" {...props} />
          <span style={{ ...cap, color: 'var(--foreground)', fontWeight: 700 }}>
            {label} · {props.stepLabels ? props.stepLabels[v[k]] : props.format ? props.format(v[k]) : v[k]}
          </span>
          <span style={cap}>{note}</span>
        </div>
      ))}
    </div>
  );
}

export function RangeDemo() {
  const [ranges, setRanges] = useState([
    { title: 'Normal', v: { min: 20, eq: 45, max: 80 } },
    { title: 'Inverse', v: { min: 85, eq: 50, max: 15 } },
    { title: 'Fold', v: { min: 70, eq: 20, max: 80 } },
    { title: 'Stepped', v: { min: 2, eq: 6, max: 12 }, lo: 1, hi: 16, steps: true },
  ]);
  const [vert, setVert] = useState({ min: 20, eq: 45, max: 80 });
  const update = (i) => (v) => setRanges((rs) => rs.map((r, j) => (j === i ? { ...r, v } : r)));
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 32 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 24, flex: '1 1 560px' }}>
        {ranges.map((r, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span style={{ ...cap, textAlign: 'left' }}><strong style={{ color: 'var(--foreground)' }}>{r.title}</strong> {rangeTag(r.v) ?? (r.steps ? 'stepped · snaps' : '')}</span>
            <ArrowRange value={r.v} onValueChange={update(i)} min={r.lo ?? 0} max={r.hi ?? 100} step={1} steps={r.steps} orientation="horizontal" />
            <span style={{ ...cap, display: 'flex', justifyContent: 'space-between' }}>
              <span>min {r.v.min}</span><span>equil {r.v.eq}</span><span>max {r.v.max}</span>
            </span>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: '1 1 260px' }}>
        <span style={{ ...cap, textAlign: 'left' }}>readOnly · locked 🔒 · disabled</span>
        <ArrowRange value={{ min: 20, eq: 45, max: 80 }} readOnly orientation="horizontal" />
        <ArrowRange value={{ min: 20, eq: 45, max: 80 }} locked orientation="horizontal" />
        <ArrowRange value={{ min: 20, eq: 45, max: 80 }} disabled orientation="horizontal" />
      </div>
      <div style={{ display: 'flex', gap: 10, alignItems: 'stretch' }}>
        <ArrowRange value={vert} onValueChange={setVert} step={1} className="h-[150px] w-6" />
        <span style={{ ...cap, textAlign: 'left', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
          <span>orientation auto → vertical</span><span>max {vert.max}</span><span>equil {vert.eq}</span><span>min {vert.min}</span>
        </span>
      </div>
    </div>
  );
}

export function MultisliderDemo() {
  const [vel, setVel] = useState([100, 40, 70, 30, 110, 50, 80, 20, 96, 44, 72, 36, 120, 60, 84, 28]);
  const [pitch, setPitch] = useState([0, 7, -5, 12, 0, 3, -12, 5]);
  const [playhead, setPlayhead] = useState(4);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 24 }}>
      <div>
        <p style={h}>Velocity per step <span style={cap}>bar · 16 steps · 0–127 · playhead {playhead + 1}</span></p>
        <Multislider value={vel} onValueChange={setVel} min={0} max={127} step={1} playhead={playhead} format={(x) => String(Math.round(x))} />
        <button type="button" style={{ ...cap, marginTop: 6 }} onClick={() => setPlayhead((p) => (p + 1) % 16)}>step playhead →</button>
      </div>
      <div>
        <p style={h}>Pitch offset <span style={cap}>bipolar · ±12 st · snaps</span></p>
        <Multislider value={pitch} onValueChange={setPitch} defaultValue={Array(8).fill(0)} min={-12} max={12} step={1} style="bipolar" format={(x) => `${x > 0 ? '+' : ''}${x} st`} />
      </div>
      <div>
        <p style={h}>Probability <span style={cap}>vertical rows</span></p>
        <Multislider defaultValue={[0.2, 0.9, 0.5, 0.7, 0.1]} orientation="vertical" className="h-28" />
      </div>
      <div>
        <p style={h}>Gated <span style={cap}>locked 🔒 · playhead still shows</span></p>
        <Multislider value={[40, 90, 60, 20, 75, 50, 100, 30]} min={0} max={127} playhead={2} locked />
      </div>
    </div>
  );
}

// Curve presets write per-segment bends into the value — the same thing you get by dragging.
const ENV_SHAPES = [
  ['straight', { attackCurve: 0, decayCurve: 0, releaseCurve: 0 }],
  ['analog (exp)', { attackCurve: 0.7, decayCurve: 0.7, releaseCurve: 0.7 }],
  ['punchy attack', { attackCurve: 0.9, decayCurve: 0, releaseCurve: 0 }],
  ['slow swell', { attackCurve: -0.8, decayCurve: 0, releaseCurve: 0 }],
  ['long tail', { attackCurve: 0, decayCurve: 0, releaseCurve: 0.9 }],
];

export function EnvelopeDemo() {
  const [env, setEnv] = useState({ attack: 120, decay: 420, sustain: 0.62, release: 900, releaseCurve: 0.6 });
  const [gate, setGate] = useState(false);
  return (
    <NumericKeyboardProvider>
    <div style={row}>
      <div style={{ width: 440, maxWidth: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <Envelope value={env} onValueChange={setEnv} gate={gate} />
        <span style={{ ...cap, textAlign: 'left' }}>
          curves — attack {formatCurve(env.attackCurve ?? 0)} · decay {formatCurve(env.decayCurve ?? 0)} · release {formatCurve(env.releaseCurve ?? 0)}
        </span>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 260 }}>
        <span style={{ ...cap, textAlign: 'left' }}>
          Drag a round handle ↕ to bend that segment alone; double-click straightens it. Square points set the times and sustain; the boxes below take exact values (drag, wheel, or tap to type).
        </span>
        <span style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {ENV_SHAPES.map(([label, curves]) => (
            <Button key={label} variant="outline" size="sm" onClick={() => setEnv((e) => ({ ...e, ...curves }))}>{label}</Button>
          ))}
        </span>
        <Button variant="secondary" size="sm" onPointerDown={() => setGate(true)} onPointerUp={() => setGate(false)} onPointerLeave={() => setGate(false)}>
          hold to play a note (gate)
        </Button>
        <span style={{ ...cap, textAlign: 'left', marginTop: 12 }}>readOnly (monitor) · numberBoxes off</span>
        <Envelope value={env} readOnly numberBoxes={false} className="h-20 w-56" />
      </div>
    </div>
    </NumericKeyboardProvider>
  );
}

// ── Module screen ────────────────────────────────────────────────────────────
// Demo glue only: in an app, each module supplies its own screen function. This
// one mirrors a bitcrusher (fold / clip / wrap past a clip level, bit depth,
// sample-and-hold) on one cycle of a test sine.
const N = 192;
const db = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' dB';

function crusherScreen(p, set) {
  const g = 10 ** (p.drive / 20), T = 10 ** (p.clipLevel / 20);
  const engaged = p.drive > 0 || p.clipLevel < 0;
  const q = p.resolution >= 24 ? 0 : 1 / 2 ** (p.resolution - 1), D = p.downsample;
  const shape = (v) => {
    if (!engaged) return v;
    v *= g;
    if (Math.abs(v) <= T) return v;
    if (p.mode === 'fold') { const u = (((v + T) % (4 * T)) + 4 * T) % (4 * T); return u < 2 * T ? u - T : 3 * T - u; }
    if (p.mode === 'wrap') return ((((v + T) % (2 * T)) + 2 * T) % (2 * T)) - T;
    return Math.sign(v) * T;
  };
  const dry = Array.from({ length: N + 1 }, (_, i) => 0.8 * Math.sin((2 * Math.PI * i) / N));
  const wet = dry.map((_, i) => { let v = shape(dry[Math.floor(i / D) * D]); if (q) v = Math.round(v / q) * q; return p.on ? v : dry[i]; });
  const crushed = p.resolution < 24 || D > 1;
  const active = p.on && engaged;
  const mode = { fold: 'Fold', clip: 'Clip', wrap: 'Wrap' }[p.mode];
  return {
    label: 'Output',
    state: !p.on ? 'bypassed' : active ? 'engaged' : 'neutral',
    stateLabel: !p.on ? 'Bypassed' : engaged && crushed ? `${mode} · crushed` : engaged ? mode : crushed ? 'Crushed' : 'Neutral',
    layers: [
      p.on && (engaged || crushed) ? { role: 'reference', samples: dry } : null,
      active && p.drive > 0 ? { role: 'push', samples: dry.map((v) => v * g) } : null,
      { role: 'signal', samples: wet, step: true, dots: p.on && D >= 4 ? Array.from({ length: Math.floor(N / D) + 1 }, (_, k) => k * D) : undefined },
    ].filter(Boolean),
    markers: [{
      id: 'clipLevel', axis: 'y', value: p.clipLevel, min: -48, max: 0, step: 0.01, default: 0,
      scale: 'db-amplitude', mirror: true, zone: 'beyond', active, label: 'Clip level', format: db,
      onValueChange: (v) => set('clipLevel', v),
    }],
    readouts: [
      { label: 'Clip level', value: db(p.clipLevel), tone: active ? 'accent' : undefined },
      { value: !p.on ? '' : [p.resolution < 24 ? `${p.resolution} bit` : null, D > 1 ? `${D}×` : null].filter(Boolean).join(' · ') || (p.drive > 0 ? `Drive ${db(p.drive)}` : '') },
    ],
    ticks: p.on && p.resolution <= 4 ? Array.from({ length: 2 ** p.resolution + 1 }, (_, k) => -1 + k * q) : [],
  };
}

function filterScreen(p, set) {
  const samples = Array.from({ length: N }, (_, i) => {
    const r = (20 * 1000 ** (i / (N - 1))) / p.cutoff;
    return 20 * Math.log10(1 / Math.sqrt((1 - r * r) ** 2 + (r / p.q) ** 2));
  });
  const hz = (v) => (v >= 1000 ? `${(v / 1000).toFixed(2)} kHz` : `${Math.round(v)} Hz`);
  return {
    label: 'Response', state: 'engaged', stateLabel: 'Low-pass', range: { min: -36, max: 18 },
    layers: [{ role: 'reference', samples: samples.map(() => 0) }, { role: 'signal', samples }],
    markers: [{ id: 'cutoff', axis: 'x', value: p.cutoff, min: 20, max: 20000, step: 1, scale: 'log', default: 1000, active: true, label: 'Cutoff', format: hz, onValueChange: (v) => set('cutoff', v) }],
    readouts: [{ label: 'Cutoff', value: hz(p.cutoff), tone: 'accent' }, { label: 'Q', value: p.q.toFixed(2) }],
  };
}

const CRUSHER = { mode: 'clip', clipLevel: 0, drive: 0, resolution: 24, downsample: 1, on: true };

export function ModuleScreenDemo() {
  const [p, setP] = useState({ ...CRUSHER, mode: 'fold', drive: 12, clipLevel: -6, resolution: 6 });
  const [f, setF] = useState({ cutoff: 1200, q: 2 });
  const set = (k, v) => setP((s) => ({ ...s, [k]: v }));
  const knob = (k, props) => (
    <div style={cell}>
      <Knob rose={false} value={p[k]} onValueChange={(v) => set(k, v)} className="size-14" {...props} />
      <span style={cap}>{k}</span>
    </div>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={row}>
        <div style={{ width: 360, maxWidth: '100%' }}><ModuleScreen {...crusherScreen(p, set)} /></div>
        <div style={{ width: 360, maxWidth: '100%' }}><ModuleScreen grid="log-frequency" {...filterScreen(f, (k, v) => setF((s) => ({ ...s, [k]: v })))} /></div>
      </div>
      <div style={{ ...row, alignItems: 'center' }}>
        <span style={{ display: 'flex', gap: 6 }}>
          {['fold', 'clip', 'wrap'].map((m) => (
            <Button key={m} size="sm" variant={p.mode === m ? 'default' : 'outline'} onClick={() => set('mode', m)}>{m}</Button>
          ))}
          <Button size="sm" variant={p.on ? 'outline' : 'default'} onClick={() => set('on', !p.on)}>{p.on ? 'bypass' : 'bypassed'}</Button>
          <Button size="sm" variant="ghost" onClick={() => setP(CRUSHER)}>defaults</Button>
        </span>
        {knob('clipLevel', { min: -48, max: 0, step: 0.01 })}
        {knob('drive', { min: 0, max: 48, step: 0.01 })}
        {knob('resolution', { min: 1, max: 24, step: 1 })}
        {knob('downsample', { min: 1, max: 100, step: 1 })}
      </div>
      <div style={row}>
        <div style={{ width: 300 }}><span style={{ ...cap, display: 'block', textAlign: 'left', marginBottom: 6 }}>size s · locked</span><ModuleScreen size="s" locked {...crusherScreen(p, set)} /></div>
        <div className="light" style={{ width: 300, padding: 12, background: 'var(--background)' }}><span style={{ ...cap, display: 'block', textAlign: 'left', marginBottom: 6 }}>light subtree</span><ModuleScreen size="s" {...crusherScreen(p, set)} /></div>
      </div>
    </div>
  );
}

// ── Module panel ─────────────────────────────────────────────────────────────
// Demo glue: an app builds these groups from its module's own description.
const dbFmt = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) + ' dB';
const CRUSHER_GROUPS = [
  { id: 'distortion', title: 'Distortion', modes: ['fold', 'clip', 'wrap'], controls: [
    { id: 'clipLevel', label: 'Clip level', min: -48, max: 0, step: 0.01, precision: 1, defaultValue: 0, format: dbFmt },
    { id: 'drive', label: 'Drive', min: 0, max: 48, step: 0.01, precision: 1, defaultValue: 0, format: dbFmt },
  ] },
  // Each parameter on the control that fits it: 24 positions get dots, 100 steps get a number box.
  { id: 'crush', title: 'Crush', stack: true, controls: [
    { id: 'resolution', kind: 'stepped', label: 'Resolution', min: 1, max: 24, step: 1, precision: 0, defaultValue: 24, format: (v) => `${Math.round(v)} bit` },
    { id: 'downsample', kind: 'box', label: 'Downsampling', min: 1, max: 100, step: 1, precision: 0, defaultValue: 1, log: true, format: (v) => `${Math.round(v)}×` },
  ] },
  // The standard Output section: two small knobs in one column; Trim fills from 0 dB.
  { id: 'output', title: 'Output', stack: true, controls: [
    { id: 'mix', kind: 'knob-s', label: 'Dry/wet', min: 0, max: 100, step: 0.01, precision: 0, defaultValue: 100, format: (v) => `${Math.round(v)} %` },
    { id: 'trim', kind: 'knob-s', label: 'Trim dB', min: -24, max: 12, step: 0.01, precision: 1, defaultValue: 0,
      format: (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(1) },
  ] },
];
// Wider than a phone on purpose: the row scales down to fit rather than wrap.
const WIDE_GROUPS = [
  { id: 'a', title: 'Tone', controls: ['Low', 'Mid', 'High', 'Air'].map((label) => ({ id: label, label, min: -12, max: 12, step: 0.1, precision: 1, defaultValue: 0 })) },
  { id: 'b', title: 'Levels', controls: ['In', 'Out'].map((label) => ({ id: label, kind: 'vslider', label, min: 0, max: 1, step: 0.01, precision: 2, defaultValue: 0.7 })) },
  { id: 'c', title: 'Space', controls: [{ id: 'width', kind: 'slider', label: 'Width', min: 0, max: 100, step: 1, precision: 0, defaultValue: 50 }] },
];

export function ModulePanelDemo() {
  const [p, setP] = useState({ ...CRUSHER, mix: 100, trim: 0, mode: 'fold', drive: 12, clipLevel: -6, resolution: 6 });
  const set = (k, v) => setP((s) => ({ ...s, [k]: v }));
  const groups = CRUSHER_GROUPS.map((g) => ({
    id: g.id,
    title: g.title,
    stack: g.stack,
    modes: g.modes && {
      label: 'Mode', value: p.mode, onValueChange: (v) => set('mode', v),
      options: g.modes.map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1), icon: m })),
    },
    controls: g.controls.map((c) => ({ ...c, value: p[c.id], onValueChange: (v) => set(c.id, v) })),
  }));
  const power = { on: p.on, onToggle: () => set('on', !p.on) };
  const [w, setW] = useState({});
  const wide = WIDE_GROUPS.map((g) => ({
    ...g,
    controls: g.controls.map((c) => ({ ...c, value: w[c.id] ?? c.defaultValue, onValueChange: (v) => setW((s) => ({ ...s, [c.id]: v })) })),
  }));
  // The drawer: one height for every module, 240–400 px, with three resting stops.
  const [dh, setDh] = useState(DRAWER_STOPS.full);
  const stops = [['Compact', DRAWER_STOPS.compact], ['Medium', DRAWER_STOPS.medium], ['Full', DRAWER_STOPS.full]];
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      <div style={{ ...row, alignItems: 'center' }}>
        <span style={{ fontSize: 11 }}>Drawer height</span>
        {stops.map(([label, v]) => (
          <Button key={label} size="sm" variant={dh === v ? 'default' : 'outline'} onClick={() => setDh(v)}>{label} {v}</Button>
        ))}
        <input type="range" min={DRAWER_MIN_HEIGHT} max={DRAWER_MAX_HEIGHT} value={dh} onChange={(e) => setDh(Number(e.target.value))} aria-label="Drawer height" />
        <span style={{ fontSize: 11 }}>{dh} px</span>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start', overflowX: 'auto', padding: '0 16px 16px' }}>
        <ModulePanel name="Bitcrusher" stage="1 of 2" focused drawerHeight={dh} power={power} screen={crusherScreen(p, set)} groups={groups} />
        <ModulePanel name="Equaliser" stage="2 of 2" drawerHeight={dh} groups={wide} />
      </div>
      <div className="light" style={{ display: 'flex', gap: 8, padding: 12, background: 'var(--background)' }}>
        <ModulePanel name="Bitcrusher" stage="light subtree" drawerHeight={dh} power={power} screen={crusherScreen(p, set)} groups={groups} />
      </div>
    </div>
  );
}

// ── Chain: header drag, meter, assign overlay ──────────────────────────────────────
// Demo glue: which letter holds which control is the host's own state.
const LETTERS = ['X', 'Y', 'Z'];
// A fake stereo signal: two slow swells, the right one quieter.
function stereoSignal() {
  const t = performance.now() / 1000;
  const swell = (f, p) => 0.5 + 0.5 * Math.sin(t * f + p);
  return [0.6 * swell(1.3, 0) * (0.8 + 0.2 * Math.random()), 0.35 * swell(0.9, 1) * (0.8 + 0.2 * Math.random())];
}

export function ModuleChainAssignDemo() {
  const [p, setP] = useState({ ...CRUSHER, mix: 100, trim: 0, mode: 'fold', drive: 12, clipLevel: -6, resolution: 6 });
  const set = (k, v) => setP((s) => ({ ...s, [k]: v }));
  // Pre-held so every state shows at once: Drive by X, Dry/wet by Y.
  const [held, setHeld] = useState({ drive: 'X', mix: 'Y' });
  const [assigning, setAssigning] = useState(true);
  const [letter, setLetter] = useState('X');
  const [order, setOrder] = useState(['crusher', 'tone']);
  const [on, setOn] = useState({ crusher: true, tone: true });
  const [folded, setFolded] = useState({ crusher: false, tone: true });
  const fold = (id) => ({ folded: folded[id], onToggle: () => setFolded((s) => ({ ...s, [id]: !s[id] })) });
  const groups = CRUSHER_GROUPS.map((g) => ({
    id: g.id,
    title: g.title,
    stack: g.stack,
    modes: g.modes && {
      label: 'Mode', value: p.mode, onValueChange: (v) => set('mode', v),
      options: g.modes.map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1), icon: m })),
    },
    controls: g.controls.map((c) => ({ ...c, value: p[c.id], onValueChange: (v) => set(c.id, v), tag: held[c.id], locked: !!held[c.id] })),
  }));
  const [w, setW] = useState({});
  const tone = WIDE_GROUPS.slice(0, 1).map((g) => ({
    ...g,
    controls: g.controls.map((c) => ({ ...c, value: w[c.id] ?? c.defaultValue, onValueChange: (v) => setW((s) => ({ ...s, [c.id]: v })), tag: held[c.id], locked: !!held[c.id] })),
  }));
  const overlay = (c) => {
    const owner = held[c.id];
    const state = !owner ? 'open' : owner === letter ? 'own' : 'other';
    const toggle = () => setHeld((h) => { const n = { ...h }; if (n[c.id]) delete n[c.id]; else n[c.id] = letter; return n; });
    const label = state === 'open' ? `Assign to ${letter}` : state === 'own' ? `Release from ${letter}` : `Held by ${owner}`;
    return <ModuleControlBadge state={state} label={label} onPress={state === 'other' ? undefined : toggle}>{state === 'open' ? 'map' : owner}</ModuleControlBadge>;
  };
  const move = (id) => ({
    label: `Move ${id === 'crusher' ? 'Bitcrusher' : 'Tone'}`,
    keys: 'ArrowLeft ArrowRight',
    // Keyboard reorder on the focused header: the host decides what a key does.
    onKeyDown: (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      setOrder((o) => { const i = o.indexOf(id); const j = e.key === 'ArrowLeft' ? i - 1 : i + 1; if (j < 0 || j >= o.length) return o; const n = [...o]; [n[i], n[j]] = [n[j], n[i]]; return n; });
    },
  });
  const panels = {
    crusher: <ModulePanel key="crusher" name="Bitcrusher" sub="Crystal Dust Grit" fold={fold('crusher')} focused headerDrag={move('crusher')} power={{ on: on.crusher, onToggle: () => setOn((s) => ({ ...s, crusher: !s.crusher })) }} drawerHeight={DRAWER_STOPS.compact} groups={groups} controlOverlay={assigning ? overlay : undefined} />,
    tone: <ModulePanel key="tone" name="Tone" fold={fold('tone')} headerDrag={move('tone')} power={{ on: on.tone, onToggle: () => setOn((s) => ({ ...s, tone: !s.tone })) }} drawerHeight={DRAWER_STOPS.compact} groups={tone} controlOverlay={assigning ? overlay : undefined} />,
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      <div style={{ ...row, alignItems: 'center' }}>
        <Button size="sm" variant={assigning ? 'default' : 'outline'} onClick={() => setAssigning((a) => !a)}>{assigning ? 'assigning' : 'assign'}</Button>
        <span style={{ display: 'flex', gap: 6 }}>
          {LETTERS.map((l) => (
            <Button key={l} size="sm" variant={letter === l ? 'default' : 'outline'} onClick={() => setLetter(l)}>{l}</Button>
          ))}
        </span>
        <span style={{ fontSize: 11 }}>Focus a module's header and press ← / → to reorder; double-click a header or a column to fold or open.</span>
      </div>
      <ModuleChain inLabel="in" outLabel="out" aria-label="Chain" style={{ padding: '8px 16px' }}>
        {panels[order[0]]}
        <ModuleMeter key="meter" source={stereoSignal} label={`Level after ${order[0] === 'crusher' ? 'Bitcrusher' : 'Tone'}`} />
        {panels[order[1]]}
        <ModuleChainAdd key="add" label="Add module" />
      </ModuleChain>
    </div>
  );
}

// A rack wider than its box, with the overview strip in place of the native scrollbar: drag the
// window, click a block, or roll the wheel over the strip.
const RACK = ['Axes', 'Mixer', 'Synth I', 'Synth II', 'Filter', 'Bus force', 'Delay', 'Reverb', 'Comp', 'Limiter'];
const rackGroups = (name) => [{
  id: 'main',
  title: name,
  controls: [
    { id: 'gain', label: 'Gain', value: 0, min: -24, max: 24, step: 0.1, precision: 1, unit: 'dB' },
    { id: 'mix', label: 'Mix', value: 100, min: 0, max: 100, step: 1, precision: 0, unit: '%' },
  ],
}];
export function ModuleChainOverviewDemo() {
  const [overview, setOverview] = useState(true);
  const [bar, setBar] = useState(0);
  const [selection, setSelection] = useState(['Synth II', 'Delay']);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 0 }}>
      <div style={{ ...row, alignItems: 'center' }}>
        <Button size="sm" variant={overview ? 'default' : 'outline'} onClick={() => setOverview((o) => !o)}>{overview ? 'overview strip' : 'native scrollbar'}</Button>
        <span style={{ fontSize: 11 }}>Click a module to select it; Shift + click a header to add or remove; ← / → on a header. Selected: {selection.join(', ') || 'none'} · bar {bar} px</span>
      </div>
      <div style={{ maxWidth: 720, minWidth: 0, border: '1px dashed var(--border)' }}>
        <ModuleChain overview={overview} selectable selection={selection} onSelectionChange={setSelection} onScrollbarHeight={setBar} inLabel="in" outLabel="out" aria-label="Rack" style={{ paddingInline: 12 }}>
          {RACK.map((name) => (
            <ModulePanel key={name} selectionId={name} name={name} drawerHeight={DRAWER_STOPS.compact} groups={rackGroups(name)} />
          ))}
          <ModuleChainAdd key="add" label="Add module" />
        </ModuleChain>
      </div>
    </div>
  );
}

// Module corners: drag the theme's corner and the cap, in px, and see the module follow.
export function ModuleCornersDemo() {
  const [p, setP] = useState({ ...CRUSHER, mix: 100, trim: 0, mode: 'fold', drive: 12, clipLevel: -6, resolution: 6 });
  const set = (k, v) => setP((s) => ({ ...s, [k]: v }));
  const [radius, setRadius] = useState(22);
  const [cap, setCap] = useState(9);
  const groups = CRUSHER_GROUPS.map((g) => ({
    id: g.id,
    title: g.title,
    stack: g.stack,
    modes: g.modes && {
      label: 'Mode', value: p.mode, onValueChange: (v) => set('mode', v),
      options: g.modes.map((m) => ({ value: m, label: m[0].toUpperCase() + m.slice(1), icon: m })),
    },
    controls: g.controls.map((c) => ({ ...c, value: p[c.id], onValueChange: (v) => set(c.id, v) })),
  }));
  const power = { on: p.on, onToggle: () => set('on', !p.on) };
  const card = Math.min(radius, cap);
  const slider = (label, value, onChange, max) => (
    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 12 }}>
      <span style={{ width: 150 }}>{label}</span>
      <input type="range" min={0} max={max} step={1} value={value} onChange={(e) => onChange(Number(e.target.value))} style={{ width: 220 }} />
      <span style={{ fontVariantNumeric: 'tabular-nums', width: 44 }}>{value} px</span>
    </label>
  );
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
      {slider("Theme corner (--radius)", radius, setRadius, 32)}
      {slider('Module cap', cap, setCap, 32)}
      <span style={{ fontSize: 12 }}>Module corner {card} px · inside (screen, sections, buttons) {card / 2} px</span>
      <div style={{ '--radius': `${radius}px`, '--module-radius-max': `${cap}px`, maxWidth: 360 }}>
        <ModulePanel name="Bitcrusher" focused drawerHeight={DRAWER_STOPS.full} power={power} screen={crusherScreen(p, set)} groups={groups} />
      </div>
    </div>
  );
}

// Routing diagram: the level each branch of a parallel stage is trimmed by (1/n), as the host shows it.
const trimHint = (n) => `−${(-20 * Math.log10(1 / n)).toFixed(1).replace(/\.0$/, '')} dB`;
const R = ['I', 'II', 'III'];
const summaryOf = (stages) => routingSummary(stages, R.map((label) => ({ label })));
// The body glyphs the Orbiter Studio names bodies with (its body switcher).
const WORLD_GLYPH = <Icon name="entangled-world" />;
const MOON_GLYPH = <Moon aria-hidden />;
const STAR_GLYPH = <Sun aria-hidden />;
// Each part's chain, and whether it holds an instrument (the host's rule: the World's first stage
// holds exactly I and the parts with an instrument).
const DEMO_BODIES = {
  world: { label: 'World', icon: WORLD_GLYPH, accent: 'var(--ps-entity-world)', io: ['MIDI in', 'to the Star, and sent to the Moon'], dims: [['Sampler → Grain → Delay', true], ['Filter → Chorus', false], ['Tape → Reverb', false]] },
  moon: { label: 'Moon', icon: MOON_GLYPH, accent: 'var(--ps-entity-collection)', io: ['send from the World', 'return to the Star'], dims: [['Shimmer', false], ['Tape delay', false], ['Freeze', false]] },
  star: { label: 'Star', icon: STAR_GLYPH, accent: 'var(--ps-entity-clip)', io: ['World + Moon return', 'out'], dims: [['Mix → EQ', false], ['Glue compressor', false], ['Limiter', false]] },
};
const SHAPES = { 1: [[[0]]], 2: [[[0], [1]], [[0, 1]]], 3: [[[0], [1], [2]], [[0], [1, 2]], [[0, 1], [2]], [[0, 1, 2]]] };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const legal = (id, stages, n) => {
  if (id !== 'world') return true;
  const head = [0, 1, 2].filter((d) => d < n && (d === 0 || DEMO_BODIES.world.dims[d][1]));
  return same([...stages[0]].sort(), head);
};
const dimsOf = (id) => DEMO_BODIES[id].dims.map(([summary, inst], i) => ({ label: R[i], summary, tag: inst ? 'instrument' : undefined }));
const DRAWER_HEIGHTS = [[240, 'Compact · 240'], [328, 'Medium · 328'], [400, 'Max · 400']];

function useDemoBodies() {
  const [b, setB] = useState({ world: { n: 3, st: [[0], [1, 2]], sel: 1 }, moon: { n: 2, st: [[0, 1]], sel: 0 }, star: { n: 3, st: [[0], [1], [2]], sel: 0 } });
  const patch = (id, p) => setB((s) => ({ ...s, [id]: { ...s[id], ...p } }));
  return [b, patch];
}

/** One body in a drawer of `height`: its parts' cards, the diagram in the room left, the shapes it may take. */
function BodyDrawer({ id, state, patch, height }) {
  const B = DEMO_BODIES[id];
  const { n, st, sel } = state;
  const inner = height - 24;
  return (
    <div style={{ display: 'flex', gap: 12, padding: 12, height, boxSizing: 'border-box', width: 1200, border: '1px solid rgba(255,255,255,0.14)' }}>
      <div style={{ width: 224, flex: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {R.map((r, i) => {
          const on = i < n;
          const can = (i === n && n < 3) || (i === n - 1 && n > 1);
          const toggle = () => {
            const n2 = on ? i : i + 1;
            patch(id, { n: n2, st: SHAPES[n2].find((p) => legal(id, p, n2)), sel: on ? Math.min(sel, n2 - 1) : i });
          };
          return (
            <RoutingPartCard key={r} style={{ flex: 1 }} label={r} switchLabel={`Dimension ${r}`} accent={B.accent} on={on} selected={i === sel}
              summary={B.dims[i][0] + (B.dims[i][1] ? ' · instrument' : '')}
              note={can ? undefined : on ? (n === 1 ? 'always on' : 'in use') : `enable ${R[n]} first`}
              onToggle={can ? toggle : undefined} onSelect={() => patch(id, { sel: i })} />
          );
        })}
      </div>
      <RoutingDiagram aria-label={`${B.label} routing: ${summaryOf(st)}`} stages={st} dimensions={dimsOf(id)} selected={sel} onSelect={(d) => patch(id, { sel: d })}
        accent={B.accent} inLabel={B.io[0]} outLabel={B.io[1]} parallelHint={trimHint} width={1200 - 24 - 224 - 220 - 24} height={inner} />
      <div style={{ width: 220, flex: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
        {SHAPES[n].filter((p) => legal(id, p, n)).map((p) => (
          <RoutingPreset key={summaryOf(p)} style={{ flex: 1 }} stages={p} label={summaryOf(p)} accent={B.accent} selected={same(p, st)} onClick={() => patch(id, { st: p })} />
        ))}
      </div>
    </div>
  );
}

export function RoutingShapesDemo() {
  const [b, patch] = useDemoBodies();
  const [body, setBody] = useState('world');
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div style={{ display: 'flex', gap: 6 }}>
        {Object.keys(DEMO_BODIES).map((id) => (
          <Button key={id} size="sm" variant={id === body ? 'default' : 'outline'} onClick={() => setBody(id)}>{DEMO_BODIES[id].label}</Button>
        ))}
      </div>
      {DRAWER_HEIGHTS.map(([h, label]) => (
        <div key={h} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 11, opacity: 0.6 }}>{label}</span>
          <BodyDrawer id={body} state={b[body]} patch={patch} height={h} />
        </div>
      ))}
      <span style={{ fontSize: 11, opacity: 0.6 }}>The seven common shapes · disabled</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {[...SHAPES[1], ...SHAPES[2], ...SHAPES[3]].map((p) => (
          <RoutingDiagram key={summaryOf(p)} stages={p} dimensions={dimsOf('moon')} accent="var(--ps-entity-collection)" parallelHint={trimHint} width={380} height={170} disabled />
        ))}
      </div>
    </div>
  );
}

export function RoutingSystemDemo() {
  const [b] = useDemoBodies();
  const [opened, setOpened] = useState('');
  const bodyOf = (id) => ({ label: DEMO_BODIES[id].label, icon: DEMO_BODIES[id].icon, accent: DEMO_BODIES[id].accent, stages: b[id].st, dimensions: dimsOf(id) });
  const bodies = { source: bodyOf('world'), aux: bodyOf('moon'), main: bodyOf('star') };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <span style={{ fontSize: 11, opacity: 0.6 }}>opened: {opened || '—'}</span>
      {DRAWER_HEIGHTS.map(([h, label]) => (
        <div key={h} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 11, opacity: 0.6 }}>All bodies · {label}</span>
          <SystemDiagram aria-label="All bodies" {...bodies} onOpen={setOpened} width={1176} height={h - 24} />
        </div>
      ))}
      {DRAWER_HEIGHTS.map(([h, label]) => (
        <div key={`o${h}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span style={{ fontSize: 11, opacity: 0.6 }}>Overview · {label}</span>
          <OrbitOverview aria-label="Overview" {...bodies} onOpen={setOpened} width={1176} height={h - 24} />
        </div>
      ))}
    </div>
  );
}
