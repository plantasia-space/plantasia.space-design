import { useMemo, useState } from 'react';
import { FolderPlus, Trash2 } from 'lucide-react';

import { Button, ButtonGroup, DataList } from '../../../src/react/index.ts';

/* A file browser is the clearest thing to demo a data list with: typed columns, a state that has to
 * stay legible when the column is gone, groups that behave like folders, and a bulk action with real
 * consequences. The copy here is illustrative — every string the component shows is injectable. */

const FILES = [
  { id: '1', name: 'river-mouth-dawn.wav', collection: 'Slow water', mb: 48.2, date: '2026-08-14', kind: 'wav', state: 'device' },
  { id: '2', name: 'reeds-shallow-02.aiff', collection: 'Slow water', mb: 31.7, date: '2026-08-12', kind: 'aiff', state: 'device' },
  { id: '3', name: 'hydrophone-noon.wav', collection: 'Slow water', mb: 96.4, date: '2026-08-09', kind: 'wav', state: 'cloud' },
  { id: '4', name: 'ice-melt-drip.flac', collection: 'Slow water', mb: 18.9, date: '2026-07-30', kind: 'flac', state: 'device' },
  { id: '5', name: 'estuary-wind.wav', collection: 'Slow water', mb: 62.1, date: '2026-07-22', kind: 'wav', state: 'missing' },
  { id: '6', name: 'ember-crackle-loop.wav', collection: 'Fireside', mb: 12.4, date: '2026-08-16', kind: 'wav', state: 'device' },
  { id: '7', name: 'drum-circle-104.aiff', collection: 'Fireside', mb: 27.8, date: '2026-08-16', kind: 'aiff', state: 'device' },
  { id: '8', name: 'ash-and-breath.wav', collection: 'Fireside', mb: 44.0, date: '2026-08-02', kind: 'wav', state: 'cloud' },
  { id: '9', name: 'night-chorus.flac', collection: 'Fireside', mb: 71.3, date: '2026-07-28', kind: 'flac', state: 'device' },
  { id: '10', name: 'spore-print-01.wav', collection: null, mb: 9.6, date: '2026-08-18', kind: 'wav', state: 'device' },
  { id: '11', name: 'mycelium-hum.wav', collection: null, mb: 22.5, date: '2026-08-11', kind: 'wav', state: 'cloud' },
  { id: '12', name: 'test-bounce.mp3', collection: null, mb: 5.2, date: '2026-08-05', kind: 'mp3', state: 'device' },
  { id: '13', name: 'unnamed-take.wav', collection: null, mb: 3.1, date: '2026-07-19', kind: 'wav', state: 'missing' },
];

const STATES = {
  device: { label: 'On this machine', short: 'On device', color: 'color-mix(in oklab, var(--foreground) 85%, transparent)' },
  cloud: { label: 'Library only', short: 'Library only', color: 'var(--ps-entity-world)' },
  missing: { label: 'Missing', short: 'Missing', color: 'var(--destructive)' },
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

const size = (mb) => (mb >= 1000 ? `${(mb / 1024).toFixed(1)} GB` : `${mb.toFixed(1)} MB`);

function date(iso) {
  const d = new Date(iso);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/* The dot carries the state so the state column can be dropped on a narrow layout without losing it.
 * A square, never a circle — audio is the square entity. */
function StateDot({ state }) {
  return (
    <span
      aria-hidden
      style={{ width: 7, height: 7, flex: 'none', display: 'block', background: STATES[state].color }}
    />
  );
}

function Name({ file }) {
  return (
    <span style={{ display: 'flex', alignItems: 'center', gap: 7, overflow: 'hidden' }}>
      <StateDot state={file.state} />
      <span
        style={{
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
          opacity: file.state === 'missing' ? 0.55 : 1,
        }}
      >
        {file.name}
      </span>
    </span>
  );
}

const columns = [
  { key: 'name', header: 'Name', width: 'minmax(180px,1fr)', cell: (f) => <Name file={f} />, sortValue: (f) => f.name },
  { key: 'collection', header: 'Collection', width: '124px', hideable: true, cell: (f) => <span style={{ opacity: 0.6 }}>{f.collection ?? '—'}</span>, sortValue: (f) => f.collection },
  { key: 'mb', header: 'Size', width: '76px', align: 'end', cell: (f) => <span style={{ opacity: 0.6 }}>{size(f.mb)}</span>, sortValue: (f) => f.mb },
  { key: 'date', header: 'Date added', shortHeader: 'Date', width: '112px', hideable: true, cell: (f) => <span style={{ opacity: 0.6, whiteSpace: 'nowrap' }}>{date(f.date)}</span>, sortValue: (f) => f.date },
  { key: 'kind', header: 'Kind', width: '54px', hideable: true, cell: (f) => <span style={{ opacity: 0.6 }}>{f.kind}</span>, sortValue: (f) => f.kind },
  { key: 'state', header: 'State', width: '116px', cell: (f) => <span style={{ color: STATES[f.state].color, whiteSpace: 'nowrap' }}>{STATES[f.state].label}</span>, sortValue: (f) => STATES[f.state].label },
];

const grouping = {
  groupOf: (f) => (f.collection ? { key: f.collection, label: f.collection } : null),
  ungroupedLabel: 'No collection',
  summary: (rows) => {
    const missing = rows.filter((r) => r.state === 'missing').length;
    const total = rows.reduce((sum, r) => sum + r.mb, 0);
    return `${rows.length} ${rows.length === 1 ? 'file' : 'files'} · ${size(total)}${missing ? ` · ${missing} missing` : ''}`;
  },
};

const empty = {
  title: 'The garden is quiet—for now.',
  description: 'Nothing lives on this device. Open a collection and keep an audio here; it will play without a connection.',
};

function removalCopy(rows) {
  const one = rows.length === 1;
  const freed = size(rows.reduce((sum, r) => sum + r.mb, 0));
  const missing = rows.filter((r) => r.state === 'missing').length;
  const missingNote = missing
    ? missing === rows.length
      ? ' Already missing from disk.'
      : ` ${missing} of them ${missing === 1 ? 'is' : 'are'} already missing.`
    : '';
  return {
    title: one ? `Remove ${rows[0].name} from this machine?` : `Remove ${rows.length} files from this machine?`,
    body: `${one ? 'It stays' : 'They stay'} in your library and will stream when you are connected. Freeing ${freed}.${missingNote}`,
  };
}

function Caption({ children }) {
  return (
    <p style={{ fontSize: '0.7rem', lineHeight: 1.5, color: 'var(--muted-foreground)', maxWidth: '60ch', margin: '0.5rem 0 0' }}>
      {children}
    </p>
  );
}

function useLocalFiles() {
  const [files, setFiles] = useState(FILES);
  const [selected, setSelected] = useState([]);
  const remove = (rows) => {
    const gone = new Set(rows.map((r) => r.id));
    setFiles((current) => current.filter((f) => !gone.has(f.id)));
    setSelected([]);
  };
  const reset = () => {
    setFiles(FILES);
    setSelected([]);
  };
  return { files, selected, setSelected, remove, reset };
}

function common(list) {
  return {
    rows: list.files,
    columns,
    rowId: (f) => f.id,
    grouping,
    empty,
    defaultSort: { key: 'name', direction: 'asc' },
    title: 'Local files',
    caption: `${list.files.length} audios · ${list.files.filter((f) => f.state === 'device').length} on this machine`,
    selectionMode: 'multiple',
    selected: list.selected,
    onSelectedChange: list.setSelected,
    selectionSummary: (rows, total) =>
      `${rows.length} of ${total} selected · ${size(rows.reduce((sum, r) => sum + r.mb, 0))}`,
    actions: [
      {
        key: 'add',
        label: 'Add to a collection',
        shortLabel: 'Add',
        strip: true,
        icon: <FolderPlus style={{ width: 13, height: 13 }} strokeWidth={1} />,
        onAction: () => {},
      },
      {
        key: 'remove',
        label: 'Remove from device',
        shortLabel: 'Remove',
        destructive: true,
        strip: true,
        icon: <Trash2 style={{ width: 13, height: 13 }} strokeWidth={1} />,
        confirm: removalCopy,
        onAction: list.remove,
      },
    ],
  };
}

const COMPACT_MODES = [
  ['always', 'always on'],
  ['button', 'Select button'],
  ['long-press', 'press and hold'],
];

export function DataListDemo() {
  const wide = useLocalFiles();
  const phone = useLocalFiles();
  const [compactSelection, setCompactSelection] = useState('always');
  const dragDemo = useLocalFiles();
  const [dropped, setDropped] = useState(null);
  const narrowAuto = useLocalFiles();
  const narrowTable = useLocalFiles();

  /* Several hundred rows, to see the window do its job. */
  const many = useMemo(
    () =>
      Array.from({ length: 312 }, (_, i) => ({
        id: `take-${i}`,
        name: `take-${String(i + 1).padStart(3, '0')}${(i + 1) % 4 === 0 ? '.aiff' : '.wav'}`,
        collection: ['Slow water', 'Fireside', 'Unsorted'][i % 3],
        mb: 2 + ((i * 37) % 90) + ((i % 7) / 10),
        date: `2026-0${(i % 8) + 1}-${String(1 + ((i * 13) % 28)).padStart(2, '0')}`,
        kind: (i + 1) % 4 === 0 ? 'aiff' : 'wav',
        state: ['device', 'cloud', 'missing'][i % 7 === 0 ? 2 : i % 3 === 0 ? 1 : 0],
      })),
    [],
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '3rem' }}>
      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', marginBottom: '0.75rem' }}>
          <h2 style={{ fontSize: '1.25rem', margin: 0 }}>DataList — desktop</h2>
          <Button variant="ghost" size="sm" onClick={wide.reset}>
            reset demo
          </Button>
        </div>
        <DataList
          {...common(wide)}
          layout="table"
          height={420}
          aria-label="Local files"
        />
        <Caption>
          Click a header to sort, again to reverse. Click a row to select, shift-click for a range, or
          use the arrow keys and space once the list has focus. Right-click a row for every action —
          inside the selection it acts on all of it, outside it selects that row first. The strip at
          the foot carries the primary action only, and removing always asks first.
        </Caption>
      </section>

      <section>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.75rem', marginBottom: '0.75rem', flexWrap: 'wrap' }}>
          <h2 style={{ fontSize: '1.25rem', margin: 0 }}>DataList — compact</h2>
          <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>checkboxes</span>
          <ButtonGroup>
            {COMPACT_MODES.map(([mode, label]) => (
              <Button
                key={mode}
                size="sm"
                variant={compactSelection === mode ? 'default' : 'ghost'}
                onClick={() => {
                  setCompactSelection(mode);
                  phone.setSelected([]);
                }}
              >
                {label}
              </Button>
            ))}
          </ButtonGroup>
        </div>
        <div style={{ width: 390 }}>
          <DataList
            {...common(phone)}
            layout="compact"
            compactSelection={compactSelection}
            height={560}
            aria-label="Local files, compact"
            compact={{
              primary: (f) => <Name file={f} />,
              secondary: (f) => `${f.collection ?? 'No collection'} · ${f.kind} · ${date(f.date)}`,
              trailing: (f) => (
                <>
                  <span style={{ opacity: 0.72, fontVariantNumeric: 'tabular-nums' }}>{size(f.mb)}</span>
                  <span style={{ fontSize: 11, color: STATES[f.state].color }}>{STATES[f.state].short}</span>
                </>
              ),
              sortKeys: ['name', 'mb', 'date'],
            }}
          />
        </div>
        <Caption>
          Two-line rows and a thumb-sized strip. How the checkboxes arrive is the consumer&apos;s call:
          always on, behind a “Select” button, or on press-and-hold. Press-and-hold needs a real mouse
          hold here — click and keep the button down for half a second.
        </Caption>
      </section>

      <section>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.75rem' }}>Long list</h2>
        <DataList
          rows={many}
          columns={columns}
          rowId={(f) => f.id}
          grouping={grouping}
          defaultSort={{ key: 'name', direction: 'asc' }}
          layout="table"
          height={280}
          title="Every take"
          caption={`${many.length} rows`}
          aria-label="Long list"
        />
        <Caption>
          Above 200 rows the body mounts through a window at a fixed row height, so scrolling stays
          cheap on a phone. Nothing about the declaration changes — grouping, sorting and the pinned
          group header all still work, because the header of the group the window opens inside is put
          back at the top.
        </Caption>
      </section>

      <section>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.75rem' }}>Drag out of the list</h2>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ width: 520 }}>
            <DataList
              {...common(dragDemo)}
              layout="table"
              height={280}
              aria-label="Local files, draggable"
              drag={{
                onDragStart: (ids) => setDropped(`dragging ${ids.length}`),
                onDragEnd: (ids, event) => {
                  const over = document.elementFromPoint(event.clientX, event.clientY);
                  setDropped(
                    over?.closest('[data-demo-drop]')
                      ? `dropped ${ids.length} on ${over.closest('[data-demo-drop]').dataset.demoDrop}`
                      : 'released over nothing',
                  );
                },
                onDragCancel: () => setDropped('cancelled'),
                preview: (ids) => `${ids.length} ${ids.length === 1 ? 'audio' : 'audios'}`,
              }}
            />
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', width: 260 }}>
            {['a stage', 'the rail'].map((name) => (
              <div
                key={name}
                data-demo-drop={name}
                style={{
                  height: 92,
                  border: '1px solid var(--divider)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '0.75rem',
                  color: 'var(--muted-foreground)',
                }}
              >
                {name}
              </div>
            ))}
            <span style={{ fontSize: '0.7rem', fontFamily: 'var(--font-mono)' }}>
              {dropped ?? 'drag a row sideways'}
            </span>
          </div>
        </div>
        <Caption>
          Drag a row sideways — vertical still scrolls the list, and a gesture that starts scrolling
          never becomes a drag. Dragging a row nobody selected selects it first. The list owns the
          gesture and the preview; these two boxes stand in for the app&apos;s own drop targets,
          which the library never knows about.
        </Caption>
      </section>

      <section>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.75rem' }}>In a narrow panel</h2>
        <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
          <div style={{ width: 400 }}>
            <DataList {...common(narrowAuto)} height={300} aria-label="Local files, auto layout" />
            <Caption>
              Default <code>layout=&quot;auto&quot;</code> in a 400px container. It should be showing
              two-line rows: the fold is measured from this box, not from the window.
            </Caption>
          </div>
          <div style={{ width: 400 }}>
            <DataList
              {...common(narrowTable)}
              layout="table"
              height={300}
              aria-label="Local files, forced table"
            />
            <Caption>
              The same box with <code>layout=&quot;table&quot;</code> forced. Six columns need more
              width than this, so the body scrolls sideways and the header slides with it — nothing
              is silently cut off the right edge.
            </Caption>
          </div>
        </div>
      </section>

      <section>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.75rem' }}>Unframed</h2>
        <DataList
          {...common(wide)}
          frame={false}
          layout="table"
          height={280}
          title={undefined}
          caption={undefined}
          aria-label="Local files, unframed"
        />
        <Caption>
          The same list with <code>frame={'{false}'}</code> — no box, so it sits on the page like any
          other section instead of redrawing the page edge.
        </Caption>
      </section>

      <section>
        <h2 style={{ fontSize: '1.25rem', margin: '0 0 0.75rem' }}>States the component owns</h2>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap' }}>
          <DataList
            rows={[]}
            columns={columns}
            rowId={(f) => f.id}
            layout="table"
            height={240}
            style={{ width: 380 }}
            empty={empty}
            aria-label="Empty"
          />
          <DataList
            rows={FILES}
            columns={columns}
            rowId={(f) => f.id}
            layout="table"
            height={240}
            style={{ width: 380 }}
            error="This device's index could not be read."
            labels={{ errorDescription: 'The files are still there. We lost the list of them.' }}
            onRetry={() => {}}
            aria-label="Error"
          />
          <DataList
            rows={[]}
            columns={columns}
            rowId={(f) => f.id}
            layout="table"
            height={240}
            style={{ width: 380 }}
            loading
            aria-label="Loading"
          />
        </div>
      </section>
    </div>
  );
}
