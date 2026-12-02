import { OrbitOverview, RoutingDiagram, SystemDiagram, type RoutingBody, type RoutingDimension, type RoutingSend, type RoutingSendRow } from '../../../src/react/module-components/index.ts';

// The routing diagrams in the states the host feeds them: sends leaving from their own ring, one entry per
// Moon ring, Solo with its direct line, a silent or absent Moon, the main mixer's levels.

const WORLD = 'var(--ps-entity-world)';
const MOON = 'var(--ps-entity-collection)';
const STAR = 'var(--ps-entity-clip)';
const R = ['I', 'II', 'III'];
const dims = (extra: (i: number) => Partial<RoutingDimension> = () => ({})): RoutingDimension[] => R.map((label, i) => ({ label, ...extra(i) }));
const row = (label: string, value: string, o: Partial<RoutingSendRow> = {}): RoutingSendRow => ({ label, value, ...o });
const send = (from: number, to: number, label: string, o: Partial<RoutingSend> = {}): RoutingSend => ({ from, to, label, ...o });

const nine = [0, 1, 2].flatMap((f) => [0, 1, 2].map((t) => send(f, t, ['−13', '+6', '−12', '+2', '−3', '16', '−9', '+2', '−6'][f * 3 + t])));
const body = (label: string, accent: string, stages: number[][], extra: Partial<RoutingBody> = {}): RoutingBody => ({ label, accent, stages, dimensions: dims(), ...extra });

const frame = { background: 'var(--background)', border: '1px solid var(--border)', width: 'max-content' } as const;
const Caption = ({ children }: { children: string }) => <div style={{ fontSize: 11, opacity: 0.6, margin: '14px 0 4px' }}>{children}</div>;

export function RoutingStatesDemo() {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <Caption>All bodies · nine sends, each from its own ring into its own Moon ring; Main mix levels at the head of the Star</Caption>
      <SystemDiagram
        width={1000}
        height={360}
        source={body('World', WORLD, [[0, 1], [2]])}
        aux={body('Moon', MOON, [[0, 1, 2]], { dimensions: dims((i) => ({ caption: ['−3 dB · C', '0 dB · L40', '−6 dB · R25'][i] })) })}
        main={body('Star', STAR, [[0]], { mix: { label: 'Main mix', source: '0 dB', aux: '−3 dB' } })}
        sends={nine}
        sendsUnit="dB"
      />
      <Caption>All bodies · the Moon holds no modules: the sends still reach it, nothing returns
      </Caption>
      <SystemDiagram
        width={1000}
        height={360}
        source={body('World', WORLD, [[0], [1], [2]], { dimensions: dims(() => ({ caption: '0 dB' })) })}
        aux={body('Moon', MOON, [[0, 1, 2]], { silent: true, dimensions: dims((i) => ({ state: 'empty', caption: ['0 dB · C', '0 dB · R 16', '−3 dB · R 17'][i] })) })}
        main={body('Star', STAR, [[0]], { mix: { label: 'Main mix', source: '+6 dB', aux: '−3 dB' } })}
        labels={{ silentReturn: 'nothing returns · no modules in the Moon' }}
        sends={nine}
        sendsUnit="dB"
      />
      <Caption>All bodies · World Solo on I (direct line), a Pre send, a send to a switched-off Moon dimension</Caption>
      <SystemDiagram
        width={1000}
        height={360}
        source={body('World', WORLD, [[0], [1], [2]], { note: 'solo I', soloDirect: [0], dimensions: dims((i) => (i === 0 ? { solo: true } : { state: 'muted' })) })}
        aux={body('Moon', MOON, [[0, 1, 2]], { dimensions: dims((i) => (i === 2 ? { state: 'off', caption: 'off' } : {})) })}
        main={body('Star', STAR, [[0]], { mix: { label: 'Main mix', source: '0 dB', aux: '−3 dB' } })}
        sends={[send(0, 0, '−6', { pre: true }), send(0, 2, '0', { live: false }), send(1, 1, '0', { live: false })]}
      />
      <Caption>All bodies · no Moon: the sends are kept and go nowhere</Caption>
      <SystemDiagram
        width={1000}
        height={330}
        source={body('World', WORLD, [[0], [1]])}
        aux={body('Moon', MOON, [], { absent: true })}
        main={body('Star', STAR, [[0]])}
        sends={[send(0, 0, '−6'), send(1, 0, '0')]}
      />
      <Caption>Moon view · each ring has its own entry box; no shared start</Caption>
      <div style={frame}>
        <RoutingDiagram
          stages={[[0, 1, 2]]}
          sendsSide="in"
          accent={MOON}
          sendAccent={MOON}
          width={900}
          height={280}
          dimensions={dims((i) => ({
            caption: ['−3 dB · C', '0 dB · L40', '−6 dB · R25'][i],
            sends: [[row('I', '−6'), row('II', '0'), row('III', '−9')], [row('I', '0', { pre: true }), row('III', '0')], [row('II', '−12', { live: false })]][i],
            ...(i === 2 ? { state: 'off' as const } : {}),
          }))}
          outLabel="return to the Star"
        />
      </div>
      <Caption>Moon view · serial, Solo on I with its direct return</Caption>
      <div style={frame}>
        <RoutingDiagram
          stages={[[0], [1]]}
          sendsSide="in"
          accent={MOON}
          sendAccent={MOON}
          width={900}
          height={240}
          soloDirect={[0]}
          directLabel="direct return · solo"
          dimensions={dims((i) => (i === 0 ? { solo: true, sends: [row('I', '0')], caption: '0 dB · C' } : { state: 'muted', sends: [row('II', '−6', { live: false })], caption: 'silenced' }))}
          outLabel="return to the Star"
        />
      </div>
      <Caption>World view · each ring's send box, its tab Pre or Post, its Level under it</Caption>
      <div style={frame}>
        <RoutingDiagram
          stages={[[0, 1], [2]]}
          sendsSide="out"
          accent={WORLD}
          sendAccent={MOON}
          width={900}
          height={300}
          inLabel="MIDI in"
          outLabel="to the Star, and sent to the Moon"
          dimensions={dims((i) => ({
            caption: ['−3 dB', 'Level Off', '0 dB'][i],
            sends: [[row('→ I', '−6'), row('→ II', '0')], [row('→ II', '−4', { pre: true })], [row('→ III', '−3')]][i],
          }))}
        />
      </div>
      <Caption>Overview · the send count, dashed when nothing is live</Caption>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <OrbitOverview
          width={720}
          height={300}
          source={body('World', WORLD, [[0], [1], [2]])}
          aux={body('Moon', MOON, [[0, 1, 2]])}
          main={body('Star', STAR, [[0]])}
          sends={nine}
          sendLabel={(live) => `${live} sends`}
        />
        <OrbitOverview
          width={720}
          height={300}
          source={body('World', WORLD, [[0], [1]])}
          aux={body('Moon', MOON, [], { absent: true })}
          main={body('Star', STAR, [[0]])}
          sends={[send(0, 0, '−6'), send(1, 0, '0')]}
          sendLabel={(live, kept) => `${live || kept} sends · kept`}
        />
      </div>
    </div>
  );
}
