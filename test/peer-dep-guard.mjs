// ─────────────────────────────────────────────────────────────────────────────
// peer-dep guard — proves a generic design-lib consumer is not forced to
// install the clock package, and certainly not `three`.
//
// The `./react/timeline` kit binds to the headless clock in
// `entangled-worlds-orbiters-shared` (an OPTIONAL peer dependency). The whole
// `entangled-worlds-orbiters-shared` package declares `three`/`three-stdlib` as peers
// for its 3D entries (`.`/`./world`/`./moons`), but its `./clock*` subpaths are
// framework-free AND three-free. This test enforces, against the BUILT output, that:
//
//   1. package.json declares the clock pkg as an OPTIONAL peer, and never mentions three.
//   2. Nothing the main `./react` surface loads (its entries and every chunk they import) ever
//      references the clock package — so a Button consumer pulls neither it nor three.
//   3. The timeline kit references ONLY the `…/clock*` subpaths — never the bare package
//      main (which needs three), and nothing references `three` anywhere in dist.
//
// Run after a build (`npm run guard` builds first). Reads dist; needs no clock install.
// ─────────────────────────────────────────────────────────────────────────────
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const dist = join(root, 'dist')
const CLOCK_PKG = 'entangled-worlds-orbiters-shared'

const failures = []
const pass = (msg) => console.log(`  ✓ ${msg}`)
const fail = (msg) => {
  failures.push(msg)
  console.log(`  ✗ ${msg}`)
}

function walk(dir, exts) {
  const out = []
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const s = statSync(p)
    if (s.isDirectory()) out.push(...walk(p, exts))
    else if (exts.some((e) => name.endsWith(e))) out.push(p)
  }
  return out
}

const rel = (p) => p.slice(dist.length + 1)
const isTimeline = (p) => rel(p).startsWith('timeline/')

// ── 1. manifest ───────────────────────────────────────────────────────────────
console.log('manifest:')
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
const allDepBuckets = { ...pkg.dependencies, ...pkg.peerDependencies }
if (pkg.peerDependencies?.[CLOCK_PKG]) pass(`${CLOCK_PKG} is a peer dependency`)
else fail(`${CLOCK_PKG} must be a peer dependency`)
if (pkg.peerDependenciesMeta?.[CLOCK_PKG]?.optional === true) pass(`${CLOCK_PKG} peer is optional`)
else fail(`${CLOCK_PKG} peer must be marked optional in peerDependenciesMeta`)
if (pkg.dependencies?.[CLOCK_PKG]) fail(`${CLOCK_PKG} must NOT be a hard dependency (optional peer only)`)
else pass(`${CLOCK_PKG} is not a hard dependency`)
for (const bucket of ['dependencies', 'peerDependencies']) {
  if (pkg[bucket]?.three || pkg[bucket]?.['three-stdlib']) fail(`three must never appear in ${bucket}`)
}
if (!allDepBuckets.three && !allDepBuckets['three-stdlib']) pass('three is absent from deps + peerDeps')

// ── 2 + 3. built output ─────────────────────────────────────────────────────────
if (!existsSync(dist)) {
  fail('dist/ not found — run `npm run build` first (or `npm run guard`)')
} else {
  const files = walk(dist, ['.js', '.d.ts'])
  const timelineFiles = files.filter(isTimeline)
  if (timelineFiles.length === 0) fail('no dist/timeline output found — did the build run?')

  console.log('\nmain ./react surface (non-timeline dist):')
  // The bundler hoists code shared by several entries into chunks at the dist root, so a chunk's
  // place says nothing about who loads it. What matters is what the main surface REACHES: walk the
  // relative imports from every non-timeline entry and check each file it can load.
  const isChunk = (p) => /^chunk-[\w-]+\.js$/.test(rel(p))
  const importsOf = (p) =>
    [...readFileSync(p, 'utf8').matchAll(/(?:from|import)\s*["'](\.{1,2}\/[^"']+\.js)["']/g)].map((m) => join(dirname(p), m[1]))
  const reached = new Set()
  const visit = (p) => {
    if (reached.has(p) || !existsSync(p)) return
    reached.add(p)
    if (p.endsWith('.js')) importsOf(p).forEach(visit)
  }
  files.filter((p) => !isTimeline(p) && !isChunk(p)).forEach(visit)
  const leaked = [...reached].filter((p) => readFileSync(p, 'utf8').includes(CLOCK_PKG))
  if (leaked.length === 0) pass(`nothing the main surface loads references ${CLOCK_PKG}`)
  else leaked.forEach((p) => fail(`the main surface loads ${rel(p)}, which references ${CLOCK_PKG}`))
  // A root chunk only the timeline loads belongs to the kit.
  const kitFiles = timelineFiles.concat(files.filter((p) => isChunk(p) && !reached.has(p)))

  console.log('\ntimeline kit imports:')
  // Every clock specifier the timeline references must be a `…/clock` or `…/clock/*` subpath.
  const specRe = new RegExp(`${CLOCK_PKG}(/[\\w./-]*)?`, 'g')
  const badSpecs = new Set()
  let sawClock = false
  for (const p of kitFiles) {
    const txt = readFileSync(p, 'utf8')
    for (const m of txt.matchAll(specRe)) {
      const sub = m[1] || '' // '' = bare main, '/clock', '/clock/sync', …
      if (sub === '/clock' || sub.startsWith('/clock/')) sawClock = true
      else badSpecs.add(m[0])
    }
  }
  if (sawClock) pass('timeline references the headless …/clock* subpaths')
  else fail('timeline never references …/clock* — type contract not wired?')
  if (badSpecs.size === 0) pass('timeline references ONLY …/clock* (never the three-bound package main)')
  else [...badSpecs].forEach((s) => fail(`timeline references a non-clock entry: "${s}" (drags in three)`))

  console.log('\nthree containment:')
  const threeRe = /["']three(-stdlib)?["']|\/three(-stdlib)?["'/]/
  const threeHits = files.filter((p) => threeRe.test(readFileSync(p, 'utf8')))
  if (threeHits.length === 0) pass('no dist file references three / three-stdlib')
  else threeHits.forEach((p) => fail(`dist file references three: ${rel(p)}`))
}

console.log('')
if (failures.length) {
  console.error(`peer-dep guard FAILED (${failures.length}):`)
  failures.forEach((f) => console.error(`  - ${f}`))
  process.exit(1)
}
console.log('peer-dep guard PASSED — ./react is clock-free; timeline pulls only the headless clock; three is never forced.')
