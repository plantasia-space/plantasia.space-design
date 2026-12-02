// The DNA figures must keep producing EXACTLY the geometry the app that authored them
// produced. Those figures are already released and already on world cards: if the output
// drifts, the next time a world is re-released its art silently changes — including for
// authors who never touched it.
//
// So this suite is a parity suite, not a snapshot suite. It sweeps a matrix of real
// inputs through the package's generators and through a reference copy of the original
// implementation (test/fixtures/dna-reference.ts), and asserts the doubles match bit for
// bit — no tolerance. It also pins the determinism contract (same inputs, same figure)
// and checks that the world figure's build/project split is genuinely separable.
//
// Bundled with esbuild and run under node; see the package `test` script.

import {
  fitToCanvas,
  buildWorldFigure,
  projectWorldFigure,
  worldFigure,
  buildFloraFigure,
  buildGeographyFigure,
  buildFaunaFigure,
  buildSocietyFigure,
  buildHistoryFigure,
} from '../src/dna';
import {
  refWorldFigure,
  refFloraFigure,
  refGeographyFigure,
  refFaunaFigure,
  refSocietyFigure,
  refHistoryFigure,
} from './fixtures/dna-reference';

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

/** Exact equality, including the sign of zero, so no drift can hide behind a tolerance. */
function sameFigure(a: Figure, b: Figure, label: string) {
  if (a.segs.length !== b.segs.length) {
    assert(false, `${label}: segment count ${a.segs.length} vs ${b.segs.length}`);
    return;
  }
  for (let i = 0; i < a.segs.length; i++) {
    for (let c = 0; c < 4; c++) {
      if (!Object.is(a.segs[i][c], b.segs[i][c])) {
        assert(false, `${label}: seg ${i}[${c}] ${a.segs[i][c]} vs ${b.segs[i][c]}`);
        return;
      }
    }
  }
  for (const k of ['minX', 'minY', 'maxX', 'maxY'] as const) {
    if (!Object.is(a.bounds[k], b.bounds[k])) {
      assert(false, `${label}: bounds.${k} ${a.bounds[k]} vs ${b.bounds[k]}`);
      return;
    }
  }
  assert(true, `${label}: ${a.segs.length} segments identical to the original`);
}

// Real world identifiers (Mongo ids) so the seed path is exercised the way it is in production.
const WORLD_IDS = ['6710a2f4b8c1d20012ab34cd', '68a3f19c22de4b0011ff0022', ''];

// ── the world figure ─────────────────────────────────────────────────────────
// Includes the metrics the release actually carries, plus the both-spellings case and
// the "no metrics at all" case that older worlds hit.
const WORLD_CASES = [
  { label: 'defaults', params: {} },
  { label: 'no metrics, stage 6', params: { cleavageStage: 6 } },
  { label: 'stage 0 (single cell)', params: { cleavageStage: 0 } },
  { label: 'stage 3', params: { cleavageStage: 3 } },
  { label: 'stage above range clamps', params: { cleavageStage: 11 } },
  {
    label: 'earth-like metrics',
    params: { planetMetrics: { frequency_cpd: 1 / 365.25, gravity_ms2: 9.80665 } },
  },
  {
    label: 'fast, heavy planet',
    params: { planetMetrics: { frequency_cpd: 4.2, gravity_ms2: 24.5 } },
  },
  {
    label: 'slow, light planet',
    params: { planetMetrics: { frequency_cpd: 0.004, gravity_ms2: 2.1 } },
  },
  {
    label: 'camelCase metric spellings',
    params: { planetMetrics: { frequencyCpd: 4.2, gravityMs2: 24.5 } },
  },
  { label: 'zero metrics fall back', params: { planetMetrics: { frequency_cpd: 0, gravity_ms2: 0 } } },
  { label: 'explicit numeric seed', params: { seed: 123456789 } },
  { label: 'explicit string seed', params: { seed: 'a-string-seed' } },
];

for (const worldId of WORLD_IDS) {
  for (const c of WORLD_CASES) {
    const params = { ...c.params, worldId } as any;
    sameFigure(
      worldFigure(params) as Figure,
      refWorldFigure(params) as Figure,
      `world / ${c.label} / id="${worldId}"`
    );
  }
}

// ── flora ────────────────────────────────────────────────────────────────────
const FLORA_TYPES = [
  [],
  ['mechanical'],
  ['crystalline'],
  ['parasitic'],
  ['symbiotic'],
  ['symbiotic', 'bioluminescent'],
  ['mechanical', 'crystalline', 'parasitic'],
];
const CULTURAL = [
  undefined,
  'industrial',
  'decorative',
  'spiritual',
  'forbidden',
  'sustenance',
  'medicine',
];
for (const worldId of WORLD_IDS) {
  for (const abundance of [1, 3, 5]) {
    for (const types of FLORA_TYPES) {
      for (const culturalValue of CULTURAL) {
        const p = { abundance, types, culturalValue, worldId } as any;
        sameFigure(
          buildFloraFigure(p) as Figure,
          refFloraFigure(p) as Figure,
          `flora / a=${abundance} t=[${types}] c=${culturalValue} id="${worldId}"`
        );
      }
    }
  }
}

// ── geography ────────────────────────────────────────────────────────────────
const GEO_CASES = [
  { terrestrial: [], freshwater: [], marine: [] },
  { terrestrial: ['Desert'], freshwater: [], marine: [] },
  { terrestrial: ['Tropical Rainforest', 'Wetlands'], freshwater: ['Rivers'], marine: [] },
  // The ocean world from a real release: crosses the wet-vs-arid threshold with a
  // coastal marine biome, which is the branch that swaps in the denser rule set.
  {
    terrestrial: [],
    freshwater: ['Rivers', 'Estuaries'],
    marine: ['Open Ocean (Pelagic Zone)', 'Coral Reefs', 'Coastal / Neritic Zone'],
  },
  {
    terrestrial: ['Desert', 'Savanna / Tropical Grassland'],
    freshwater: [],
    marine: ['Coastal / Neritic Zone'],
  },
];
for (const worldId of WORLD_IDS) {
  for (const g of GEO_CASES) {
    for (const gravity of [undefined, 9.81, 12.4, 7.2]) {
      const p = { ...g, gravity, worldId } as any;
      sameFigure(
        buildGeographyFigure(p) as Figure,
        refGeographyFigure(p) as Figure,
        `geography / t=${g.terrestrial.length} f=${g.freshwater.length} m=${g.marine.length} grav=${gravity} id="${worldId}"`
      );
    }
  }
}

// ── fauna ────────────────────────────────────────────────────────────────────
for (const worldId of WORLD_IDS) {
  for (const diversity of [1, 3, 5]) {
    for (const intelligence of [undefined, 'basic', 'advanced', 'sentient', 'collective']) {
      for (const relationship of [
        undefined,
        'conflict',
        'worship',
        'symbiosis',
        'domestication',
      ]) {
        for (const gravity of [undefined, 12.4, 7.2]) {
          const p = { diversity, intelligence, relationship, gravity, worldId } as any;
          sameFigure(
            buildFaunaFigure(p) as Figure,
            refFaunaFigure(p) as Figure,
            `fauna / d=${diversity} i=${intelligence} r=${relationship} grav=${gravity} id="${worldId}"`
          );
        }
      }
    }
  }
}

// ── society ──────────────────────────────────────────────────────────────────
for (const worldId of WORLD_IDS) {
  for (const energy of [
    undefined,
    'organic',
    'renewable',
    'fossil',
    'nuclear',
    'magical',
    'cosmic',
  ]) {
    for (const civilization of [
      undefined,
      'networked',
      'symbiotic',
      'cooperative',
      'nomadic',
    ]) {
      for (const beliefs of [undefined, 'universal harmony', 'renewal cycle', 'shared consciousness']) {
        for (const techLevel of [undefined, 'crystal-tech', 'living-tech', 'harmony-tech']) {
          const p = { civilization, beliefs, techLevel, energy, worldId } as any;
          sameFigure(
            buildSocietyFigure(p) as Figure,
            refSocietyFigure(p) as Figure,
            `society / e=${energy} c=${civilization} b=${beliefs} t=${techLevel} id="${worldId}"`
          );
        }
      }
    }
  }
}

// ── history ──────────────────────────────────────────────────────────────────
for (const worldId of WORLD_IDS) {
  for (const age of [undefined, 'young', 'ancient', 'primordial', 'dying', 'reborn']) {
    for (const foundingEvent of [
      undefined,
      'harmonious convergence',
      'creative renaissance',
      'consciousness expansion',
      'symbiotic awakening',
      'great enlightenment',
    ]) {
      for (const majorConflict of [
        undefined,
        'philosophical divide',
        'resource scarcity',
        'creative schism',
        'evolutionary pressure',
        'environmental collapse',
        'consciousness integration',
      ]) {
        const p = { age, foundingEvent, majorConflict, worldId } as any;
        sameFigure(
          buildHistoryFigure(p) as Figure,
          refHistoryFigure(p) as Figure,
          `history / a=${age} f=${foundingEvent} m=${majorConflict} id="${worldId}"`
        );
      }
    }
  }
}

// ── determinism ──────────────────────────────────────────────────────────────
// Same inputs, same figure — the property that lets a release be redrawn anywhere.
{
  const params = {
    worldId: '6710a2f4b8c1d20012ab34cd',
    planetMetrics: { frequency_cpd: 4.2, gravity_ms2: 24.5 },
  };
  sameFigure(worldFigure(params) as Figure, worldFigure(params) as Figure, 'world is deterministic');

  const flora = { abundance: 5, types: ['symbiotic'], culturalValue: 'spiritual', worldId: 'x1' };
  sameFigure(
    buildFloraFigure(flora) as Figure,
    buildFloraFigure(flora) as Figure,
    'flora is deterministic'
  );

  // A fresh but equal params object must not change the figure — nothing captures identity.
  sameFigure(
    buildSocietyFigure({ energy: 'cosmic', worldId: 'w' }) as Figure,
    buildSocietyFigure({ energy: 'cosmic', worldId: 'w' }) as Figure,
    'society is deterministic across object identity'
  );
}

// ── the build / project split ────────────────────────────────────────────────
{
  const params = {
    worldId: '6710a2f4b8c1d20012ab34cd',
    planetMetrics: { frequency_cpd: 2.5, gravity_ms2: 15 },
  };
  const figure = buildWorldFigure(params);

  // Projecting the same build twice must be stable, and must equal the one-shot helper.
  sameFigure(
    projectWorldFigure(figure) as Figure,
    worldFigure(params) as Figure,
    'projecting a built figure equals building and projecting in one call'
  );

  // The build is camera-independent: one build, many cameras, no rebuild.
  const a = projectWorldFigure(figure, figure.yaw + 30, figure.pitch);
  const b = projectWorldFigure(figure, figure.yaw, figure.pitch);
  assert(
    a.segs.length === b.segs.length,
    'moving the camera keeps the segment count (geometry was not rebuilt)'
  );
  assert(
    !Object.is(a.bounds.minX, b.bounds.minX) || !Object.is(a.bounds.maxX, b.bounds.maxX),
    'moving the camera actually changes the projection'
  );

  // Re-projecting must not mutate the built samples.
  const before = Float64Array.from(figure.points);
  projectWorldFigure(figure, 12, 34);
  let mutated = false;
  for (let i = 0; i < before.length; i++) {
    if (!Object.is(before[i], figure.points[i])) {
      mutated = true;
      break;
    }
  }
  assert(!mutated, 'projecting does not mutate the built samples');

  assert(
    figure.points.length === figure.edgeCount * figure.samplesPerEdge * 3,
    'the built sample buffer is exactly edges x samples x xyz'
  );

  // The point of the split: the per-frame pass must be far cheaper than a rebuild.
  //
  // Warmed first, and asserted with a wide margin. This is wall-clock inside the build: the project
  // loop would otherwise run cold-JIT against a warm reference rebuild, and on a loaded or
  // thermally throttled machine a tight comparison flips and fails the build for reasons that have
  // nothing to do with the code. The real gap is about 8x, so a factor of two still catches the
  // regression this exists to catch — the split collapsing — without failing on a busy laptop.
  for (let i = 0; i < 5; i++) {
    projectWorldFigure(figure, i, 10);
    refWorldFigure(params);
  }
  const REPS = 40;
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < REPS; i++) projectWorldFigure(figure, i, 10);
  const projectMs = Number(process.hrtime.bigint() - t0) / 1e6 / REPS;
  const t1 = process.hrtime.bigint();
  for (let i = 0; i < REPS; i++) refWorldFigure(params);
  const rebuildMs = Number(process.hrtime.bigint() - t1) / 1e6 / REPS;
  console.log(
    `     per-frame project ${projectMs.toFixed(3)}ms vs original rebuild ${rebuildMs.toFixed(3)}ms`
  );
  assert(
    projectMs < rebuildMs / 2,
    `the per-frame pass is far cheaper than rebuilding (${projectMs.toFixed(3)}ms < ${(rebuildMs / 2).toFixed(3)}ms)`
  );
}

// ── an empty figure must not poison the draw ─────────────────────────────────
// The world figure at cleavage stage 0 is a single cell, so it has no edges and its
// bounds stay at the +/-Infinity seeds. Left alone that becomes a NaN translate, and
// every later moveTo silently does nothing on a canvas that looks fine.
{
  const figure = buildWorldFigure({ worldId: 'w', cleavageStage: 0 });
  const empty = projectWorldFigure(figure);
  assert(figure.edgeCount === 0, 'a single-cell world has no edges');
  assert(empty.segs.length === 0, 'and so nothing to draw');

  const canvas = { clientWidth: 1024, clientHeight: 1024, width: 0, height: 0 };
  const fit = fitToCanvas(canvas as unknown as HTMLCanvasElement, empty.bounds, 2);
  assert(
    Number.isFinite(fit.scale) && Number.isFinite(fit.tx) && Number.isFinite(fit.ty),
    `an empty figure yields a finite transform (${JSON.stringify(fit)})`
  );
  assert(canvas.width === 2048 && canvas.height === 2048, 'the canvas is still sized normally');

  // The guard must not touch the ordinary path.
  const real = worldFigure({ worldId: 'w' }) as Figure;
  const realFit = fitToCanvas(canvas as unknown as HTMLCanvasElement, real.bounds, 2);
  assert(realFit.scale > 0, `a real figure still scales to fill the canvas (${realFit.scale})`);
}

if (failed) {
  console.error(`\n${failed} DNA assertion(s) failed`);
  process.exit(1);
}
console.log('\nall DNA assertions passed');
