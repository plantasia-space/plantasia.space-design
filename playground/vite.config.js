import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';
import { fileURLToPath } from 'url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Resolve the repo's primary checkout via git so .certs/ resolves from any
// worktree depth (.certs is gitignored → absent in worktrees). Same pattern as
// orbiters/entangled-worlds.
function mainWorktreeDir() {
  try {
    const raw = execSync('git rev-parse --git-common-dir', { cwd: __dirname, encoding: 'utf8' }).trim();
    const abs = path.isAbsolute(raw) ? raw : path.resolve(__dirname, raw);
    return path.dirname(abs);
  } catch {
    return path.dirname(__dirname);
  }
}

// HTTPS at local.plantasia.space:3007 is the playground's slot in the shared
// dev origin (see ps-fe/LOCAL-DEV.md). Without local certs it still boots on
// plain-HTTP localhost so the kit stays explorable from a bare clone.
const certsDir = path.join(mainWorktreeDir(), '.certs');
const certKey = path.join(certsDir, 'local.plantasia.space-key.pem');
const certPem = path.join(certsDir, 'local.plantasia.space.pem');
const hasCerts = fs.existsSync(certKey) && fs.existsSync(certPem);
if (!hasCerts) {
  console.warn('[playground] no TLS certs in .certs/ — serving plain HTTP on localhost:3007.');
}

// The Studio Timeline demo consumes the kit from source + the headless clock package.
// playground/node_modules is symlinked to the primary, and the clock subpaths only declare an
// `import` condition, so alias them explicitly to this worktree's installed copy. dedupe react so
// the source-linked kit and the playground share one React.
const wt = path.dirname(__dirname); // the design-lib checkout (this worktree)
const clockDist = path.join(wt, 'node_modules/entangled-worlds-orbiters-shared/dist/clock');

export default {
  plugins: [react(), tailwindcss()],
  resolve: {
    // Array form for precise ordering: the most specific finds first. The bare-barrel finds use a
    // `$`-anchored regex so they match ONLY the exact specifier (not its subpaths).
    alias: [
      { find: 'plantasia.space-design/react/timeline', replacement: path.join(wt, 'src/react/timeline/index.ts') },
      { find: 'plantasia.space-design/react/module-components', replacement: path.join(wt, 'src/react/module-components/index.ts') },
      { find: /^plantasia\.space-design\/react$/, replacement: path.join(wt, 'src/react/index.ts') },
      { find: /^plantasia\.space-design\/loaders$/, replacement: path.join(wt, 'src/loaders/index.ts') },
      { find: 'entangled-worlds-orbiters-shared/clock/musical', replacement: path.join(clockDist, 'musical.js') },
      { find: 'entangled-worlds-orbiters-shared/clock/sync', replacement: path.join(clockDist, 'sync.js') },
      { find: 'entangled-worlds-orbiters-shared/clock/curves', replacement: path.join(clockDist, 'curves.js') },
      { find: /^entangled-worlds-orbiters-shared\/clock$/, replacement: path.join(clockDist, 'index.js') },
    ],
    dedupe: ['react', 'react-dom'],
  },
  server: {
    port: 3007,
    // The lib's fonts come from ../src/styles/fonts, outside the playground folder; node_modules is
    // a symlink to the primary checkout's, where Vite's own client lives.
    fs: { allow: [wt, fs.realpathSync(path.join(__dirname, 'node_modules'))] },
    host: hasCerts ? 'local.plantasia.space' : 'localhost',
    https: hasCerts ? { key: fs.readFileSync(certKey), cert: fs.readFileSync(certPem) } : undefined,
    // No API proxy needed: the theme panel resolves presets/fonts from the package's baked catalog
    // (plantasia.space-design/theme), not the deprecated /system/design/theme-config backend.
  },
};
