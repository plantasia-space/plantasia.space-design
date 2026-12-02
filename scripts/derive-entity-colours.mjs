// Derive the per-preset entity colours — the five `ps-entity-*` tokens for every preset,
// light and dark, adapted to that preset's own palette.
//
//   node scripts/derive-entity-colours.mjs            → writes src/theme/source/entity-colours.source.json
//   node scripts/derive-entity-colours.mjs --sheet F  → also writes a review sheet (HTML) to F
//   node scripts/derive-entity-colours.mjs --dry      → prints a summary, writes nothing
//
// The HUE is fixed per entity, so an Orbiter is green on every preset. Only lightness and chroma
// adapt: the preset's surface lightness decides the band (dark surface → L 0.74–0.84, light surface
// → L 0.52–0.62) and its general saturation decides where in the band (and the chroma, 0.10–0.16).
// A saturated preset gets brighter, stronger accents; a muted one gets softer ones.
//
// Every colour must reach 3:1 (WCAG non-text) against the mode's background AND card. A colour that
// falls short moves in LIGHTNESS only — away from the surface — until it passes.
//
// The output is a source file, not the catalog: generate-themes.mjs fills these into each preset
// mode where the preset has not authored its own `ps-entity-*` value. Re-running this script
// re-derives every value, so hand tuning belongs in the dashboard (or presets.source.js), not here.
//
// Zero new dependencies — node built-ins only.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { defaultPresets } from '../src/theme/source/presets.source.js';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', 'src', 'theme', 'source', 'entity-colours.source.json');
const dry = process.argv.includes('--dry');
const sheetIdx = process.argv.indexOf('--sheet');
const sheetPath = sheetIdx > -1 ? process.argv[sheetIdx + 1] : null;

// Entity → fixed oklch hue, plus a chroma weight (blue and amber read louder at equal chroma, so
// they sit a little lower — same ratio as the tokens.css defaults, 0.10 vs 0.12).
export const ENTITIES = [
  { key: 'ps-entity-orbiter', label: 'Orbiter', hue: 165, weight: 1 },
  { key: 'ps-entity-track', label: 'Audio', hue: 350, weight: 1 },
  { key: 'ps-entity-world', label: 'Entangled World', hue: 230, weight: 0.85 },
  { key: 'ps-entity-clip', label: 'Release', hue: 70, weight: 0.85 },
  { key: 'ps-entity-collection', label: 'Collection', hue: 300, weight: 1 },
];
const MIN_CONTRAST = 3;
// Tokens that carry a preset's colour character (the neutrals would only drag the average down).
const SATURATION_KEYS = ['primary', 'accent', 'highlight', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5', 'sidebar-primary'];
// Chroma (oklch) at which a preset counts as fully saturated for this purpose.
const FULL_CHROMA = 0.22;

// ── colour maths (sRGB hex ↔ OKLab/OKLCH, WCAG luminance) ────────────────────
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const toLin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const fromLin = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function hexToRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(String(hex || '').trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
}

function rgbToOklch([r, g, b]) {
  const [lr, lg, lb] = [toLin(r), toLin(g), toLin(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L, C: Math.hypot(a, bb), H: ((Math.atan2(bb, a) * 180) / Math.PI + 360) % 360 };
}

// Linear sRGB (unclamped) for an oklch colour.
function oklchToLinear({ L, C, H }) {
  const h = (H * Math.PI) / 180;
  const a = C * Math.cos(h);
  const b = C * Math.sin(h);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const inGamut = (c) => oklchToLinear(c).every((v) => v >= -1e-4 && v <= 1 + 1e-4);

// Pull chroma in until the colour fits sRGB (hue and lightness kept).
function fitGamut(c) {
  let { C } = c;
  while (C > 0 && !inGamut({ ...c, C })) C = Math.max(0, C - 0.002);
  return { ...c, C };
}

const luminanceOfLinear = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
const luminanceOfHex = (hex) => luminanceOfLinear(hexToRgb(hex).map(toLin));
const luminanceOfOklch = (c) => luminanceOfLinear(oklchToLinear(c).map((v) => clamp(v, 0, 1)));
const contrast = (y1, y2) => (Math.max(y1, y2) + 0.05) / (Math.min(y1, y2) + 0.05);

const round = (v, d) => Number(v.toFixed(d));
const fmt = ({ L, C, H }) => `oklch(${round(L, 3)} ${round(C, 3)} ${H})`;
function oklchToHex(c) {
  return '#' + oklchToLinear(c).map((v) => Math.round(clamp(fromLin(clamp(v, 0, 1)), 0, 1) * 255).toString(16).padStart(2, '0')).join('');
}

// ── derivation ────────────────────────────────────────────────────────────────
/** 0 (muted) … 1 (saturated): the median chroma of the preset's colour-carrying tokens. */
function saturationOf(style) {
  const chromas = SATURATION_KEYS.map((k) => hexToRgb(style[k])).filter(Boolean).map((rgb) => rgbToOklch(rgb).C).sort((a, b) => a - b);
  if (!chromas.length) return 0;
  const mid = chromas[Math.floor(chromas.length / 2)];
  return clamp(mid / FULL_CHROMA, 0, 1);
}

function deriveMode(style, where) {
  const bg = style.background;
  const card = style.card || bg;
  // The colour maths below reads sRGB hex; say which preset breaks that instead of crashing.
  for (const [k, v] of [['background', bg], ['card', card]]) {
    if (!hexToRgb(v)) throw new Error(`${where}: ${k} "${v}" must be #rrggbb for the entity colour derivation`);
  }
  const surfaceL = rgbToOklch(hexToRgb(bg)).L;
  const darkSurface = surfaceL < 0.5;
  const sat = saturationOf(style);
  // Band: dark surface 0.74–0.84 (saturated → brighter), light surface 0.62–0.52 (saturated → deeper,
  // i.e. stronger against the paper). Chroma 0.10–0.16 follows saturation in both.
  const baseL = darkSurface ? 0.74 + 0.1 * sat : 0.62 - 0.1 * sat;
  const baseC = 0.1 + 0.06 * sat;
  const yBg = luminanceOfHex(bg);
  const yCard = luminanceOfHex(card);

  const colours = {};
  const report = {};
  for (const e of ENTITIES) {
    let c = fitGamut({ L: baseL, C: baseC * e.weight, H: e.hue });
    const ratio = () => Math.min(contrast(luminanceOfOklch(c), yBg), contrast(luminanceOfOklch(c), yCard));
    let adjusted = false;
    // Lightness only, away from the surface, until 3:1 against both bg and card.
    while (ratio() < MIN_CONTRAST && c.L > 0.2 && c.L < 0.98) {
      c = fitGamut({ ...c, L: c.L + (darkSurface ? 0.005 : -0.005), C: baseC * e.weight });
      adjusted = true;
    }
    colours[e.key] = fmt(c);
    report[e.key] = { value: fmt(c), hex: oklchToHex(c), contrast: round(ratio(), 2), adjusted };
  }
  return { colours, report, meta: { surfaceL: round(surfaceL, 3), darkSurface, saturation: round(sat, 2), bg, card } };
}

const out = {};
const sheet = [];
const failures = [];
for (const [id, preset] of Object.entries(defaultPresets)) {
  out[id] = {};
  const row = { id, label: preset.label, modes: {} };
  for (const mode of ['light', 'dark']) {
    const style = preset.styles?.[mode];
    if (!style?.background) continue;
    const d = deriveMode(style, `${id} ${mode}`);
    out[id][mode] = d.colours;
    row.modes[mode] = { ...d.meta, colours: d.report, foreground: style.foreground, border: style.border, radius: style.radius };
    for (const [k, r] of Object.entries(d.report)) if (r.contrast < MIN_CONTRAST) failures.push(`${id} ${mode} ${k} ${r.contrast}`);
  }
  sheet.push(row);
}

const sets = sheet.reduce((n, r) => n + Object.keys(r.modes).length, 0);
const adjustedCount = sheet.flatMap((r) => Object.values(r.modes).flatMap((m) => Object.values(m.colours))).filter((c) => c.adjusted).length;
console.log(`${sheet.length} presets, ${sets} sets, ${adjustedCount} colours lightness-adjusted for contrast, ${failures.length} below ${MIN_CONTRAST}:1`);
if (failures.length) console.log(failures.join('\n'));

if (!dry) {
  const header = {
    _doc: 'GENERATED by scripts/derive-entity-colours.mjs. Per-preset entity colours, filled into each preset mode by generate-themes.mjs where the preset has not authored its own ps-entity-* value. Re-run the script to re-derive; do not hand-edit.',
  };
  writeFileSync(OUT, JSON.stringify({ ...header, presets: out }, null, 2) + '\n');
  console.log(`wrote ${OUT}`);
}
if (sheetPath) {
  writeFileSync(sheetPath, JSON.stringify({ entities: ENTITIES, rows: sheet }, null, 2));
  console.log(`wrote sheet data ${sheetPath}`);
}
