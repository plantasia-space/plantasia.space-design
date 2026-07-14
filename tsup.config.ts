import { defineConfig } from 'tsup';

// ESM + d.ts for the ./react subpath. React stays external (peer); runtime deps
// (radix primitives, cva, recharts, embla, …) resolve from the consumer's
// node_modules. Module structure is preserved (one entry per source file) so
// bundlers tree-shake per component — importing Button must never pull in
// recharts. The 'use client' banner lands on every chunk: esbuild drops
// per-file directives, and several primitives use context/state so Next must
// treat them as client modules.
export default defineConfig([
  {
    entry: ['src/react/**/*.ts', 'src/react/**/*.tsx'],
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: true,
    // react stays a peer. The `./react/timeline` kit imports the headless clock from
    // `entangled-worlds-orbiters-shared/clock*` — an OPTIONAL peer dep — so keep the whole
    // package external: it resolves from the timeline consumer's node_modules, and the main
    // `./react` barrel never references it (the peer-dep guard, enforced by test/peer-dep-guard).
    external: ['react', /^entangled-worlds-orbiters-shared(\/|$)/],
    banner: { js: '"use client";' },
    outDir: 'dist',
    // clean is done ONCE up front by the build script (node rmSync). Per-config clean:true here
    // races the other configs' concurrent dts writes and silently wipes them (e.g. dist/theme.d.ts).
    clean: false,
  },
  // Framework-agnostic primitives — NO React, NO "use client" banner, so server code (Next Server
  // Components, stores) can read the values without them becoming client references. Own entry →
  // `plantasia.space-design/breakpoints`. clean:false so it doesn't wipe the react build above.
  {
    entry: { breakpoints: 'src/breakpoints.ts' },
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: false,
    outDir: 'dist',
  },
  // Framework-agnostic theme catalog + pure resolver — NO React, NO DOM, NO fetch — so Next
  // Server Components and the Vite apps' stores can resolve theme vars without a client boundary.
  // Own entry → `plantasia.space-design/theme`. clean:false to preserve the builds above.
  {
    // Root-level entry (→ dist/theme.js, dist/theme.d.ts) like `breakpoints` — a dist/theme/
    // SUBDIR output races with the react config's clean:true and gets wiped.
    entry: { theme: 'src/theme/index.ts' },
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: false,
    outDir: 'dist',
    // Bundle the generated catalog JSON into the entry (esbuild resolves JSON imports).
    loader: { '.json': 'json' },
  },
]);
