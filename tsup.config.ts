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
    // react stays a peer. The `./react/timeline` kit imports the headless clock from
    // `entangled-worlds-orbiters-shared/clock*` — an OPTIONAL peer dep — so keep the whole
    // package external: it resolves from the timeline consumer's node_modules, and the main
    // `./react` barrel never references it (the peer-dep guard, enforced by test/peer-dep-guard).
    external: ['react', /^entangled-worlds-orbiters-shared(\/|$)/],
    // The canvas loaders are their own entry (`./loaders`, below). The React components import that
    // entry instead of bundling a second copy, so a page that mounts a plain-JS boot loader and then
    // React ones parses the code once and runs one clock.
    esbuildPlugins: [
      {
        name: 'loaders-entry',
        setup(build) {
          build.onResolve({ filter: /^(\.\.\/)+loaders$/ }, () => ({ path: 'plantasia.space-design/loaders', external: true }))
        },
      },
    ],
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
  // The entangled-world DNA figures: seeded generators + 2D canvas drawing, NO React and
  // NO "use client", so an animation loop, a Node script or a server component can build
  // and draw a figure without a client boundary. Own entry → `plantasia.space-design/dna`,
  // the same shape as `breakpoints` and `theme` above.
  {
    // Output is named `dna-core` so it cannot collide with the React wrappers, which the
    // react config emits into a dist/dna/ SUBDIR (src/react/dna → dist/dna).
    // The subpath consumers import stays `/dna`; the file name is internal.
    entry: { 'dna-core': 'src/dna/index.ts' },
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: false,
    outDir: 'dist',
  },
  // A world's pictures as files (figure, QR, both in the released layout) and the names they
  // upload under. Browser only — canvas and Image — which is why it is not part of `dna`. Own
  // entry → `plantasia.space-design/dna-pictures`. `qr-code-styling` stays external (a
  // dependency) and is imported dynamically, so it loads only when a QR is drawn.
  {
    entry: { 'dna-pictures': 'src/dna-pictures/index.ts' },
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: false,
    outDir: 'dist',
    external: ['qr-code-styling'],
  },
  // The plant loaders and Orchidea's orbs: canvas figures, one shared frame loop and the Terminal
  // words, NO React and NO "use client", so a plain-JS boot screen can mount a loader before any
  // framework loads. Own entry → `plantasia.space-design/loaders`; named `loaders-core` like
  // `dna-core`, so it never collides with a react output.
  {
    entry: { 'loaders-core': 'src/loaders/index.ts' },
    format: ['esm'],
    dts: true,
    sourcemap: true,
    clean: false,
    outDir: 'dist',
  },
  // Anatomy figures. Four files, all without React and without "use client":
  //   anatomy-runtime → `plantasia.space-design/anatomy` (the page side: mount a built figure)
  //   anatomy-build   → `plantasia.space-design/anatomy/build` (Node: the kit, parts, stage and writer)
  //   anatomy-kit     → no subpath; the kit alone, read as text by `kitSource()` for figures that inline it
  //   anatomy-cli     → the `ps-anatomy` command (the line check, captures)
  // No code splitting: `kitSource()` and `runtimeSource()` read anatomy-kit.js and anatomy-runtime.js
  // as whole scripts, so neither may import a shared chunk. React's mount is in the react config above
  // (src/react/anatomy → dist/anatomy/), which is why these are named `anatomy-*`.
  {
    entry: {
      'anatomy-runtime': 'src/anatomy/index.ts',
      'anatomy-build': 'src/anatomy/build.ts',
      'anatomy-kit': 'src/anatomy/kit.ts',
      'anatomy-cli': 'src/anatomy/cli/main.ts',
    },
    format: ['esm'],
    dts: { entry: { 'anatomy-runtime': 'src/anatomy/index.ts', 'anatomy-build': 'src/anatomy/build.ts' } },
    sourcemap: false,
    splitting: false,
    clean: false,
    outDir: 'dist',
    platform: 'neutral',
    external: [/^node:/],
  },
]);
