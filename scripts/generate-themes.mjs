// Codegen: theme AUTHORING SOURCE -> shipped catalog artifact.
//
//   src/theme/source/presets.source.js  (defaultPresets map)   ─┐
//   src/theme/source/fonts.source.js    (buildFontsConfig)      ├─> src/theme/catalog.generated.json
//   src/theme/catalog.version.json      (hand-bumped version)  ─┘
//
// The catalog is the data the design library owns instead of the backend `theme-config`
// endpoint (see planning/theme-architecture/PLAN.md). The generated JSON is the single
// artifact consumers import and the future CDN serves. Never hand-edit the output.
//
// `--check` exits non-zero if the committed output is stale (for CI / pre-publish), mirroring
// `npm run components:check`.
//
// Zero new dependencies — node built-ins only.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { defaultPresets } from '../src/theme/source/presets.source.js';
import { buildFontsConfig } from '../src/theme/source/fonts.source.js';

const here = dirname(fileURLToPath(import.meta.url));
const themeDir = join(here, '..', 'src', 'theme');
const OUT = join(themeDir, 'catalog.generated.json');
const checkMode = process.argv.includes('--check');

const { version, configVersion } = JSON.parse(
  readFileSync(join(themeDir, 'catalog.version.json'), 'utf8')
);

// presets: object map -> array with id injected first (matches the backend's
// `{ id, ...preset }` key order exactly, so endpoint-shape parity is preserved).
const presets = Object.keys(defaultPresets).map((id) => ({ id, ...defaultPresets[id] }));

// ── Structure normalization ──────────────────────────────────────────────────────────────────
// Every preset must carry the SAME token set so the data-driven Theme Editor exposes every control
// (shadows, spacing, letter-spacing, radius) on EVERY preset — including ones that don't currently
// use them (e.g. ps-default had no shadow tokens, so the editor offered no way to add a shadow).
// Missing tokens are filled with NEUTRAL values, so this is render-neutral: invisible shadows
// (opacity 0), neutral tracking/spacing, and radius derived from roundedCorners (px→rem @16) so the
// corners render identically. Authored values are NEVER overwritten — only absent keys are added.
// Each fill = the value the RESOLVER effectively uses when the key is ABSENT, so adding it is
// render-NEUTRAL (only adds editor controls, never changes output). Refs: src/theme/resolver.ts —
//  - shadow offset/blur/spread: resolver falls back to '0px' (composeShadowScale)
//  - letter-spacing: absent ⇒ --tracking-normal stays at its tokens.css base 'normal'
//  - spacing: absent ⇒ inherits the tokens.css/Tailwind base '0.25rem'
//  - shadow-opacity + shadow-color + radius are CONDITIONAL (below) — a blanket value is NOT neutral.
const STATIC_FILL = {
  'shadow-color': 'hsl(0 0% 0%)', // only added for shadowless presets; paired with opacity 0 → invisible
  'shadow-blur': '0px',
  'shadow-spread': '0px',
  'shadow-offset-x': '0px',
  'shadow-offset-y': '0px',
  'letter-spacing': 'normal',
  spacing: '0.25rem',
};
const MODES = ['light', 'dark'];

// Entity colours: each preset carries its own ps-entity-* set per mode, derived from its palette by
// scripts/derive-entity-colours.mjs. Filled only where the preset has not authored the key, so a
// value set in presets.source.js always wins. tokens.css keeps the global fallback.
const entityColours = JSON.parse(readFileSync(join(themeDir, 'source', 'entity-colours.source.json'), 'utf8')).presets;
for (const p of presets) {
  for (const m of MODES) {
    const s = p.styles && p.styles[m];
    const derived = entityColours[p.id] && entityColours[p.id][m];
    if (!s || !derived) continue;
    for (const [k, v] of Object.entries(derived)) if (!(k in s)) s[k] = v;
  }
}

const allStyleKeys = new Set();
for (const p of presets) {
  for (const m of MODES) {
    Object.keys((p.styles && p.styles[m]) || {}).forEach((k) => allStyleKeys.add(k));
  }
}
for (const p of presets) {
  // radius fallback the resolver uses for an absent radius is `${roundedCorners}px` — match it
  // exactly (a /16rem form only equals px at a 16px root font, so it is NOT render-neutral).
  const radiusPx = typeof p.roundedCorners === 'number' ? `${p.roundedCorners}px` : undefined;
  for (const m of MODES) {
    const s = p.styles && p.styles[m];
    if (!s) continue;
    const hadShadowColor = 'shadow-color' in s; // authored state, captured before any fill
    for (const k of allStyleKeys) {
      if (k in s) continue; // never overwrite an authored value
      if (k === 'radius') {
        if (radiusPx != null) s[k] = radiusPx;
      } else if (k === 'shadow-opacity') {
        // The resolver defaults an ABSENT shadow-opacity to 1 when a shadow-color is authored (the
        // color carries its own alpha). So a preset that authored shadow-color but no opacity renders
        // a VISIBLE shadow today — filling '0' would hide it. Preserve: '1' when a color is authored,
        // '0' only when we're introducing a brand-new neutral shadow (stays invisible).
        s[k] = hadShadowColor ? '1' : '0';
      } else if (k in STATIC_FILL) {
        s[k] = STATIC_FILL[k];
      }
      // any other missing key (colors — none occur in practice) is left untouched, never fabricated
    }
  }
}

// fonts: pull both versioned lists out of the source builder.
const fontsCfg = buildFontsConfig({ latestVersion: configVersion });
const fontsByVersion = Object.fromEntries(
  Object.keys(fontsCfg.versions).map((v) => [v, fontsCfg.versions[v].orbiterFonts.items])
);

const catalog = {
  __generated: 'DO NOT EDIT — run `npm run theme:generate`. Source: src/theme/source/*, version: catalog.version.json',
  version,
  configVersion,
  presets,
  fontsByVersion,
};

const next = JSON.stringify(catalog, null, 2) + '\n';

if (checkMode) {
  let current = '';
  try {
    current = readFileSync(OUT, 'utf8');
  } catch {
    /* missing → stale */
  }
  if (current !== next) {
    console.error('✗ src/theme/catalog.generated.json is STALE. Run `npm run theme:generate`.');
    process.exit(1);
  }
  console.log('✓ theme catalog is up to date');
} else {
  writeFileSync(OUT, next);
  console.log(
    `✓ theme catalog generated: ${presets.length} presets, fonts ${Object.entries(fontsByVersion)
      .map(([v, list]) => `v${v}=${list.length}`)
      .join(' ')} (version ${version})`
  );
}
