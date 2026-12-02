// Redrawing a released world's DNA figures from its release alone.
//
// The point of the release adapter is that an app which never saw the authoring form can
// still draw a world's figures — and get the SAME figures the release shipped. So this suite
// runs a real released world's snapshot through the adapter and asserts that each of the six
// figures it yields is identical, double for double, to the figure the authoring form drew
// from the same world's raw parameters.
//
// It also pins the fidelity traps: the five section figures must be redrawn at the default
// gravity and with no explicit seed (that is what the form did), and a track with no narration
// section must come back as absent rather than silently defaulted.
//
// Bundled with esbuild and run under node; see the package `test` script.

import {
  dnaInputsFromRelease,
  planetMetricsFromAstronomicalBody,
  figureSectionForNarration,
  deriveElementColor,
  buildWorldFigure,
  projectWorldFigure,
  buildGeographyFigure,
  buildFloraFigure,
  buildFaunaFigure,
  buildSocietyFigure,
  buildHistoryFigure,
} from '../src/dna';
import released from './fixtures/released-world.json';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (cond) console.log('ok   -', msg);
  else {
    console.error('FAIL -', msg);
    failed++;
  }
}

type Figure = {
  segs: Array<[number, number, number, number]>;
  bounds: { minX: number; minY: number; maxX: number; maxY: number };
};

function sameFigure(a: Figure, b: Figure, label: string) {
  if (a.segs.length !== b.segs.length) {
    assert(false, `${label}: segment count ${a.segs.length} vs ${b.segs.length}`);
    return;
  }
  for (let i = 0; i < a.segs.length; i++) {
    for (let c = 0; c < 4; c++) {
      if (!Object.is(a.segs[i][c], b.segs[i][c])) {
        assert(false, `${label}: seg ${i}[${c}] differs`);
        return;
      }
    }
  }
  for (const k of ['minX', 'minY', 'maxX', 'maxY'] as const) {
    if (!Object.is(a.bounds[k], b.bounds[k])) {
      assert(false, `${label}: bounds.${k} differs`);
      return;
    }
  }
  assert(true, `${label}: ${a.segs.length} segments redrawn exactly from the release`);
}

const WORLD_ID = released.worldId as string;

// ── the adapter reads the snapshot ───────────────────────────────────────────
const inputs = dnaInputsFromRelease(released, { worldId: WORLD_ID });
assert(!!inputs, 'a released world yields drawable inputs');
if (!inputs) {
  process.exit(1);
}

assert(inputs.worldId === WORLD_ID, 'the world id survives into the inputs');

// The per-section blocks are stored as JSON strings; they must come back as real values.
assert(
  Array.isArray(inputs.geography.marine) && inputs.geography.marine.length === 3,
  `geography marine biomes parsed out of the stored JSON string (${inputs.geography.marine?.length})`
);
assert(inputs.flora.abundance === 5, `flora abundance parsed (${inputs.flora.abundance})`);
assert(
  Array.isArray(inputs.flora.types) && inputs.flora.types.includes('symbiotic'),
  'flora types parsed'
);
assert(inputs.fauna.diversity === 5, `fauna diversity parsed (${inputs.fauna.diversity})`);
assert(inputs.fauna.intelligence === 'sentient', 'fauna intelligence parsed');
assert(inputs.society.energy === 'organic', 'society energy parsed');
assert(inputs.history.age === 'ancient', 'history age parsed');
assert(
  inputs.history.majorConflict === 'consciousness integration',
  'history major conflict parsed'
);

// ── the five section figures must NOT be handed a gravity or a seed ──────────
// The authoring form passed neither, so the released images were drawn at the default.
for (const section of ['geography', 'flora', 'fauna', 'society', 'history'] as const) {
  const params = inputs[section] as Record<string, unknown>;
  assert(
    params.gravity === undefined,
    `${section} carries no gravity — matching what the form passed`
  );
  assert(params.seed === undefined, `${section} carries no explicit seed`);
}
assert(
  inputs.world.planetMetrics != null,
  'only the world figure is given planet metrics'
);

// ── each figure redrawn from the release matches the authored figure ─────────
// The right-hand side is built from the world's raw parameters, the way the form did it.
const raw = JSON.parse(
  (released.release.metadata.step_one as any).worldbuilding_elementals.geography
);
sameFigure(
  buildGeographyFigure(inputs.geography) as Figure,
  buildGeographyFigure({
    worldId: WORLD_ID,
    terrestrial: raw.terrestrialBiomes || [],
    freshwater: raw.freshwaterBiomes || [],
    marine: raw.marineBiomes || [],
  }) as Figure,
  'geography from release'
);

const rawFlora = JSON.parse(
  (released.release.metadata.step_one as any).worldbuilding_elementals.flora
);
sameFigure(
  buildFloraFigure(inputs.flora) as Figure,
  buildFloraFigure({
    worldId: WORLD_ID,
    abundance: rawFlora.abundance,
    types: rawFlora.types,
    culturalValue: rawFlora.culturalValue,
  }) as Figure,
  'flora from release'
);

const rawFauna = JSON.parse(
  (released.release.metadata.step_one as any).worldbuilding_elementals.fauna
);
sameFigure(
  buildFaunaFigure(inputs.fauna) as Figure,
  buildFaunaFigure({
    worldId: WORLD_ID,
    diversity: rawFauna.diversity,
    intelligence: rawFauna.intelligence,
    relationship: rawFauna.relationship,
  }) as Figure,
  'fauna from release'
);

const rawSociety = JSON.parse(
  (released.release.metadata.step_one as any).worldbuilding_elementals.society
);
sameFigure(
  buildSocietyFigure(inputs.society) as Figure,
  buildSocietyFigure({
    worldId: WORLD_ID,
    civilization: rawSociety.civilization,
    beliefs: rawSociety.beliefs,
    techLevel: rawSociety.techLevel,
    energy: rawSociety.energy,
  }) as Figure,
  'society from release'
);

const rawHistory = JSON.parse(
  (released.release.metadata.step_one as any).worldbuilding_elementals.history
);
sameFigure(
  buildHistoryFigure(inputs.history) as Figure,
  buildHistoryFigure({
    worldId: WORLD_ID,
    age: rawHistory.age,
    foundingEvent: rawHistory.foundingEvent,
    majorConflict: rawHistory.majorConflict,
  }) as Figure,
  'history from release'
);

// The world figure, against the metrics the form would have derived from the same body.
const body = (released.release.metadata.step_one as any).astronomical_body;
sameFigure(
  projectWorldFigure(buildWorldFigure(inputs.world)) as Figure,
  projectWorldFigure(
    buildWorldFigure({
      worldId: WORLD_ID,
      planetMetrics: {
        frequency_cpd: body.frequencyCpd ?? (body.period > 0 ? 1 / body.period : undefined),
        gravity_ms2:
          body.radius > 0 ? (9.80665 * body.mass) / (body.radius * body.radius) : undefined,
      },
    })
  ) as Figure,
  'world from release'
);

// ── derived planet metrics ───────────────────────────────────────────────────
{
  const m = planetMetricsFromAstronomicalBody({ period: 4, mass: 2, radius: 2 });
  assert(m.frequency_cpd === 0.25, `frequency falls back to one turn per period (${m.frequency_cpd})`);
  assert(
    m.gravity_ms2 === (9.80665 * 2) / 4,
    `gravity falls back to mass over radius squared (${m.gravity_ms2})`
  );

  // A stored value must win over the fallback.
  const stored = planetMetricsFromAstronomicalBody({
    period: 4,
    mass: 2,
    radius: 2,
    frequencyCpd: 9,
    gravityMs2: 3,
  });
  assert(stored.frequency_cpd === 9, 'a stored frequency wins over the derived one');
  assert(stored.gravity_ms2 === 3, 'a stored gravity wins over the derived one');

  const empty = planetMetricsFromAstronomicalBody(undefined);
  assert(
    empty.frequency_cpd === undefined && empty.gravity_ms2 === undefined,
    'a world with no astronomical body yields no metrics rather than fabricated ones'
  );
}

// ── the element colour comes from the release's style matrix ─────────────────
{
  const sm = (released.release.metadata.step_one as any).worldbuilding_elementals.styleMatrix;
  assert(
    inputs.elementColor.rgb === deriveElementColor(sm).rgb,
    `the figure colour is derived from the release's style matrix (${inputs.elementColor.rgb})`
  );
  assert(
    /^rgb\(\d+, \d+, \d+\)$/.test(inputs.elementColor.rgb),
    'the colour is in the form the canvas stroke takes'
  );
  // Determinism, and a matrix with no data still gives a usable colour.
  assert(
    deriveElementColor({ x: 0, y: 0 }).hex === deriveElementColor({ x: 0, y: 0 }).hex,
    'the element colour is deterministic'
  );
}

// ── a track's narration section ──────────────────────────────────────────────
{
  assert(figureSectionForNarration('flora') === 'flora', 'a section maps to its own figure');
  assert(
    figureSectionForNarration('worldIntroduction') === 'world',
    'the introduction maps to the world figure'
  );
  assert(
    figureSectionForNarration('narrativeCoda') === 'world',
    'the coda maps to the world figure'
  );
  // The acceptance that matters: absent, never silently defaulted.
  assert(figureSectionForNarration(null) === null, 'a track with no section returns null');
  assert(figureSectionForNarration(undefined) === null, 'an undefined section returns null');
  assert(figureSectionForNarration('') === null, 'an empty section returns null');
  assert(
    figureSectionForNarration('somethingElse') === null,
    'an unrecognised section returns null rather than a guess'
  );
}

// ── tolerating what older or partial releases look like ──────────────────────
{
  assert(dnaInputsFromRelease(null) === null, 'no release yields no inputs');
  assert(dnaInputsFromRelease({}) === null, 'a release with no snapshot yields no inputs');

  // A release whose blocks are already objects rather than JSON strings.
  const asObjects = dnaInputsFromRelease({
    metadata: {
      step_one: {
        worldbuilding_elementals: {
          flora: { abundance: 3, types: ['crystalline'], culturalValue: 'decorative' },
        },
      },
    },
  });
  assert(asObjects?.flora.abundance === 3, 'a block stored as an object is read too');

  // Unparseable data must not throw — the figure falls back to its defaults.
  const broken = dnaInputsFromRelease({
    metadata: { step_one: { worldbuilding_elementals: { flora: '{not json' } } },
  });
  assert(!!broken, 'unparseable section data does not throw');
  assert(broken?.flora.abundance === undefined, 'unparseable section data yields no value');

  // The world id may only exist on the response envelope for older releases.
  const envelope = dnaInputsFromRelease({
    worldId: 'from-envelope',
    release: { metadata: { step_one: { astronomical_body: { period: 2 } } } },
  });
  assert(
    envelope?.worldId === 'from-envelope',
    'the world id is read from the response envelope, not from the snapshot'
  );
}

if (failed) {
  console.error(`\n${failed} release assertion(s) failed`);
  process.exit(1);
}
console.log('\nall release assertions passed');
