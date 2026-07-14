// ─────────────────────────────────────────────────────────────────────────────
// tree-shake guard ("import only what you use") — proves that importing one
// track type from the timeline barrel does NOT pull the others. For each track, bundle a
// virtual entry that imports only that named export against the built barrel and assert
// the output contains that track's component and NONE of its siblings.
//
// Runs after a build (the `guard` script builds first). Uses the esbuild API directly.
// ─────────────────────────────────────────────────────────────────────────────
import { build } from 'esbuild'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const barrel = join(root, 'dist/timeline/index.js')

const TRACKS = ['AudioTrack', 'VideoTrack', 'ImageTrack', 'ShapeTrack', 'CurveTrack']
let failed = 0
const pass = (m) => console.log(`  ✓ ${m}`)
const fail = (m) => {
  failed++
  console.log(`  ✗ ${m}`)
}

if (!existsSync(barrel)) {
  console.error('dist/timeline/index.js not found — run `npm run build` first (or `npm run guard`).')
  process.exit(1)
}

function present(code, name) {
  // non-minified bundle → component fn keeps its name
  return new RegExp(`function ${name}\\b|var ${name}\\b|\\b${name} =`).test(code)
}

console.log('tree-shake: importing one track must not pull the others')
for (const track of TRACKS) {
  const result = await build({
    stdin: {
      contents: `import { ${track} } from ${JSON.stringify(barrel)}\nexport { ${track} }\n`,
      resolveDir: root,
    },
    bundle: true,
    format: 'esm',
    write: false,
    logLevel: 'silent',
    // Externalize ALL packages (react, react-dom, radix, lucide, the clock pkg, …): this test only
    // inspects the timeline's OWN module graph (relative imports stay bundled), so a cross-track leak
    // still shows up while uninstalled peers like react-dom don't break the build.
    packages: 'external',
  })
  const code = result.outputFiles[0].text
  const siblings = TRACKS.filter((t) => t !== track)
  const leaked = siblings.filter((s) => present(code, s))
  if (present(code, track) && leaked.length === 0) {
    pass(`${track} alone → bundle excludes ${siblings.join(', ')}`)
  } else {
    if (!present(code, track)) fail(`${track} alone → bundle is missing ${track} itself`)
    if (leaked.length) fail(`${track} alone → bundle LEAKS ${leaked.join(', ')}`)
  }
}

console.log('')
if (failed) {
  console.error(`tree-shake guard FAILED (${failed})`)
  process.exit(1)
}
console.log('tree-shake guard PASSED — each track type is independently importable.')
