// The anatomy figure kit, build side: a figure must come out the same every time it is built (the
// picture and its data carry one build id, and the page refuses a mismatch), and the picture must
// carry what the runtime needs to move it (a depth-sorted layer, its movers and parts).
//
// Bundled with esbuild and run under node; see the package `test` script.

import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emit, stage, trackAt, flat, uv, runs, joined, visible, type Figure } from '../src/anatomy/build';

let failed = 0;
const check = (name: string, ok: boolean) => {
  console.log(`  ${ok ? '✓' : '✗'} ${name}`);
  if (!ok) failed++;
};

function figure(): Figure {
  const T = stage(320, 220, [[-60, -60, -10], [60, 60, -10], [0, 0, 80]], { pad: 10 });
  T.island(0, 0, 56);
  T.world([0, 0, 40], 16, { stand: 20 });
  const ring = Array.from({ length: 48 }, (_, i): [number, number, number] => {
    const t = (i / 48) * Math.PI * 2;
    return [36 * Math.cos(t), 36 * Math.sin(t), 60];
  });
  const tracks = { orbit: { pts: flat(ring), period: 8, closed: true } };
  const rest = trackAt(tracks.orbit, 1);
  T.saucer(rest, 'saucer');
  T.tapped({ tap: 'bloom', kick: 'bloom' }, () => T.orchid(...uv(30, 30), 0, { size: 0.8 }));
  return { name: 'proof', width: 320, height: 220, T, data: { rest: 1, tracks, movers: [{ name: 'saucer', track: 'orbit', offset: 0, rest, bias: 6 }], events: [{ track: 'orbit', at: 0, part: 'bloom', dur: 1.2, voice: 'bloom' }] } };
}

// Hidden-line removal: a line behind a square loses the stretch the square covers.
{
  const square: [number, number][] = [[4, -2], [6, -2], [6, 2], [4, 2], [4, -2]];
  const behind = visible([[[0, 0], [10, 0]]], [square], 0.1);
  const [left, right] = behind;
  check('a line behind a square is cut in two', behind.length === 2);
  check('the covered stretch is gone and the rest kept', !!left && !!right && left[0]![0] === 0 && left[left.length - 1]![0] <= 4 && left[left.length - 1]![0] > 3.8 && right[0]![0] >= 6 && right[0]![0] < 6.2 && right[right.length - 1]![0] === 10);
  check('a line the square misses is kept whole', visible([[[0, 5], [10, 5]]], [square], 0.1)[0]!.length === 2);
  check('no cover leaves the lines as they are', visible([[[0, 0], [10, 0]]], [], 0.1)[0]!.length === 2);
  const l = runs('M0 0L1 0L1 1Z');
  check('runs reads M, L and Z as one closed polyline', l.length === 1 && l[0]!.length === 4);
  check('joined links lines end to start', joined([[[0, 0], [1, 0]], [[1, 0], [2, 0]]]).length === 1);
  let threw = false;
  try { runs('M0 0C1 1 2 2 3 3'); } catch { threw = true; }
  check('runs refuses a curve', threw);
}

const outs = [mkdtempSync(join(tmpdir(), 'anatomy-a-')), mkdtempSync(join(tmpdir(), 'anatomy-b-'))];
try {
  for (const out of outs) emit(figure(), { out, quiet: true });
  const read = (out: string, file: string) => readFileSync(join(out, file), 'utf8');
  const [a, b] = outs;
  check('the same figure builds to the same files', ['proof-dark.svg', 'proof-light.svg', 'proof.json'].every((f) => read(a, f) === read(b, f)));
  const scene = JSON.parse(read(a, 'proof.json'));
  const dark = read(a, 'proof-dark.svg');
  check('the picture and its data carry one build id', dark.includes(`data-build="${scene.build}"`) && read(a, 'proof-light.svg').includes(`data-build="${scene.build}"`));
  check('the picture has a depth-sorted layer', /<g data-layer="">/.test(dark) && /data-k="-?\d+\.\d"/.test(dark));
  check('the mover is drawn where the page can find it', dark.includes('data-mover="saucer"'));
  check('a tapped object carries what it plays', dark.includes('data-tap="bloom"') && dark.includes('data-kick="bloom"'));
  check('the data names the parts the page moves', scene.parts.bloom?.kind === 'grow' && Array.isArray(scene.camera.v));
  check('the entity colours come from the page tokens', dark.includes('var(--ps-entity-world'));
  check('each theme is its own picture', dark.includes('data-theme="dark"') && read(a, 'proof-light.svg').includes('data-theme="light"'));
} finally {
  for (const out of outs) rmSync(out, { recursive: true, force: true });
}
if (failed) {
  console.error(`anatomy: ${failed} check(s) failed`);
  process.exit(1);
}
console.log('anatomy: ok');
