// Offline unit test for icon URL resolution. Bundled with esbuild and run under node (see the
// package `test` script). Covers the live-manifest-first behaviour that lets a dashboard-published
// icon resolve with no app republish, plus the baked-map fallback.
import { resolveIconPath, resolveIconUrl, type LiveIconManifest } from '../src/react/icons/icon-resolve';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log('ok   -', msg);
  } else {
    console.error('FAIL -', msg);
    failed++;
  }
}

// A live manifest as published by the dashboard: a brand-new name not in the baked build, an entry
// with no explicit path, and an override of a baked name.
const live: LiveIconManifest = {
  iconPrefix: '/assets/icons',
  icons: {
    'dashboard-only': { path: '/assets/icons/dashboard-only.svg' },
    'no-path': {},
    play: { path: '/assets/icons/play-OVERRIDE.svg' },
  },
};

// A brand-new dashboard icon is unknown to the baked build...
assert(resolveIconPath('dashboard-only', null) === null, 'new icon: unresolved without live manifest');
// ...but resolves from the live manifest with no republish.
assert(
  resolveIconPath('dashboard-only', live) === '/assets/icons/dashboard-only.svg',
  'new icon: resolves from the live manifest',
);

// A live entry without an explicit path falls back to iconPrefix/name.svg.
assert(resolveIconPath('no-path', live) === '/assets/icons/no-path.svg', 'live entry without path uses prefix/name');

// The live manifest wins over the baked map for a name in both.
assert(resolveIconPath('play', live) === '/assets/icons/play-OVERRIDE.svg', 'live manifest overrides the baked path');

// Baked map is the fallback when there is no live manifest yet (offline / first paint).
const bakedPlay = resolveIconPath('play', null);
assert(bakedPlay === '/assets/icons/play.svg', 'baked map resolves a known icon offline');

// A name in neither resolves nowhere → the <Icon> renders an empty placeholder.
assert(resolveIconPath('does-not-exist-anywhere', live) === null, 'unknown name resolves to null');

// Full URL: baseUrl + path + cache-bust version.
assert(
  resolveIconUrl('dashboard-only', { baseUrl: 'https://herb', version: 'V1', live }) ===
    'https://herb/assets/icons/dashboard-only.svg?v=V1',
  'resolveIconUrl builds a cache-busted CDN url',
);
// No version → no ?v= suffix.
assert(
  resolveIconUrl('play', { baseUrl: 'https://herb', version: '', live: null }) === 'https://herb/assets/icons/play.svg',
  'resolveIconUrl omits the version query when version is empty',
);
// Unresolved name → null url.
assert(
  resolveIconUrl('nope', { baseUrl: 'https://herb', version: 'V1', live: null }) === null,
  'resolveIconUrl returns null for an unresolved name',
);

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log('\nAll icon-resolve assertions passed ✓');
