// Audit: are the semantic signal tokens theme-editable, and does badge text stay readable?
//
// Two independent gates, mirroring the ticket that made success/warning per-theme:
//   1. PRESENCE — every preset (light + dark) must author `success`, `success-foreground`,
//      `warning`, `warning-foreground`. Reported as "N/84".
//   2. CONTRAST — the soft `tone` badges paint their ink (`--success-on-soft` / `--warning-on-soft`)
//      on an 18% tint of the fill over the preset background. Because the ink is DERIVED from the
//      now-editable fill, a badly-chosen fill can push that text below WCAG AA (4.5:1). This sweep
//      re-derives both, composites exactly as the browser does, and reports the worst ratio.
//
// The colour maths reproduces CSS `color-mix(in oklab, …)` and gamma-space alpha compositing so the
// numbers match what a browser actually renders — a naive sRGB mix would report ratios the eye never
// sees. Zero dependencies (node built-ins only), like the other codegen/guard scripts here.
//
// Run:  node scripts/audit-semantic-tokens.mjs           → print the report
//       node scripts/audit-semantic-tokens.mjs --check   → exit non-zero if presence < 84/84 or any
//                                                           badge ink falls below AA (for CI)
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const themeDir = join(here, '..', 'src', 'theme');

// ── colour maths (sRGB ⇆ OKLab, Björn Ottosson's matrices) ───────────────────────────────────────
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const srgbToLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const linearToSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);

function linearSrgbToOklab({ r, g, b }) {
  const l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b;
  const m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b;
  const s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b;
  const l_ = Math.cbrt(l), m_ = Math.cbrt(m), s_ = Math.cbrt(s);
  return {
    L: 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_,
    a: 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_,
    b: 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_,
  };
}
function oklabToLinearSrgb({ L, a, b }) {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3, m = m_ ** 3, s = s_ ** 3;
  return {
    r: 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    g: -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    b: -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  };
}
// { r,g,b } are gamma-encoded sRGB in [0,1]; `oklab`/`a` carried alongside for mixing.
const srgbToOklab = (rgb) =>
  linearSrgbToOklab({ r: srgbToLinear(rgb.r), g: srgbToLinear(rgb.g), b: srgbToLinear(rgb.b) });
function oklabToSrgb(lab) {
  const lin = oklabToLinearSrgb(lab);
  return { r: clamp01(linearToSrgb(lin.r)), g: clamp01(linearToSrgb(lin.g)), b: clamp01(linearToSrgb(lin.b)) };
}

// ── parse the colour syntaxes actually used in the tokens (hex, oklch/oklab, named) ──────────────
function parseColor(input) {
  const str = String(input).trim();
  if (str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
  if (str === 'black') return { r: 0, g: 0, b: 0, a: 1 };
  if (str === 'white') return { r: 1, g: 1, b: 1, a: 1 };
  if (str.startsWith('#')) {
    let h = str.slice(1);
    // Expand shorthand: #rgb → #rrggbb, #rgba → #rrggbbaa (each nibble doubled).
    if (h.length === 3 || h.length === 4) h = h.split('').map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) throw new Error(`unsupported hex: ${str}`);
    const rgba = {
      r: parseInt(h.slice(0, 2), 16) / 255,
      g: parseInt(h.slice(2, 4), 16) / 255,
      b: parseInt(h.slice(4, 6), 16) / 255,
      a: h.length === 8 ? parseInt(h.slice(6, 8), 16) / 255 : 1,
    };
    // A malformed digit yields NaN, which would sail through `ratio < AA` as false — reject loudly.
    if (![rgba.r, rgba.g, rgba.b, rgba.a].every(Number.isFinite)) throw new Error(`unparseable hex: ${str}`);
    return rgba;
  }
  const okl = str.match(/^okl(ch|ab)\(([^)]+)\)$/i);
  if (okl) {
    const isLch = okl[1].toLowerCase() === 'ch';
    const [main, alphaPart] = okl[2].split('/');
    const parts = main.trim().split(/\s+/);
    const num = (t) => (t.endsWith('%') ? parseFloat(t) / 100 : parseFloat(t));
    const a = alphaPart != null ? num(alphaPart.trim()) : 1;
    const L = num(parts[0]);
    let lab;
    if (isLch) {
      const C = parseFloat(parts[1]);
      const H = (parseFloat(parts[2]) * Math.PI) / 180;
      lab = { L, a: C * Math.cos(H), b: C * Math.sin(H) };
    } else {
      lab = { L, a: parseFloat(parts[1]), b: parseFloat(parts[2]) };
    }
    return { ...oklabToSrgb(lab), a };
  }
  throw new Error(`unsupported colour syntax: ${input}`);
}

// CSS `color-mix(in oklab, A pct%, B)` with premultiplied alpha → resolved { r,g,b,a } sRGB.
function mixOklab(aColor, pct, bColor) {
  const A = parseColor(aColor), B = parseColor(bColor);
  const wA = pct / 100, wB = 1 - wA;
  const alpha = wA * A.a + wB * B.a;
  const labA = srgbToOklab(A), labB = srgbToOklab(B);
  // premultiply the coords by each endpoint's alpha, mix, then un-premultiply
  const mix = (kA, kB) => (wA * kA * A.a + wB * kB * B.a) / (alpha || 1);
  const lab = { L: mix(labA.L, labB.L), a: mix(labA.a, labB.a), b: mix(labA.b, labB.b) };
  return { ...oklabToSrgb(lab), a: alpha };
}

// Gamma-space alpha composite (matches browser default over an opaque backdrop).
function compositeOver(fg, bg) {
  return {
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
  };
}

const relLuminance = ({ r, g, b }) =>
  0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b);
function contrastRatio(fg, bg) {
  const l1 = relLuminance(fg), l2 = relLuminance(bg);
  const [hi, lo] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (hi + 0.05) / (lo + 0.05);
}

// The exact badge `tone` recipe: ink = color-mix(oklab, fill onSoftPct%, anchor); chip = fill @18%
// over the preset background. `onSoft` mirrors tokens.css so the derived side stays a single source.
const ON_SOFT = {
  light: { pct: 55, anchor: 'black' },
  dark: { pct: 72, anchor: 'white' },
};
function badgeContrast(fill, background, mode) {
  const { pct, anchor } = ON_SOFT[mode];
  const ink = mixOklab(fill, pct, anchor); // opaque
  const tint = mixOklab(fill, 18, 'transparent'); // alpha 0.18
  const chip = compositeOver(tint, parseColor(background));
  return contrastRatio(ink, chip);
}

// ── audit ────────────────────────────────────────────────────────────────────────────────────────
const AA = 4.5; // WCAG AA for normal text
const SIGNAL_KEYS = ['success', 'success-foreground', 'warning', 'warning-foreground'];
const MODES = ['light', 'dark'];

function run() {
  const catalog = JSON.parse(readFileSync(join(themeDir, 'catalog.generated.json'), 'utf8'));
  const presets = catalog.presets ?? [];

  let present = 0;
  const total = presets.length * MODES.length;
  const missing = [];
  const worst = { success: { ratio: Infinity }, warning: { ratio: Infinity } };
  const failures = [];

  for (const p of presets) {
    for (const mode of MODES) {
      const style = p.styles?.[mode];
      if (!style) continue;
      const has = SIGNAL_KEYS.every((k) => style[k]);
      if (has) present += 1;
      else missing.push(`${p.id} (${mode}): ${SIGNAL_KEYS.filter((k) => !style[k]).join(', ')}`);

      const bg = style.background;
      for (const signal of ['success', 'warning']) {
        const fill = style[signal];
        if (!fill || !bg) continue;
        const ratio = badgeContrast(fill, bg, mode);
        if (ratio < worst[signal].ratio) worst[signal] = { ratio, preset: `${p.id} (${mode})` };
        // A non-finite ratio (unparseable colour) must count as a FAILURE — `NaN < AA` is false and
        // would otherwise pass silently.
        if (!Number.isFinite(ratio) || ratio < AA)
          failures.push(`${p.id} (${mode}) ${signal}: ${Number.isFinite(ratio) ? `${ratio.toFixed(2)}:1` : 'NaN'}`);
      }
    }
  }

  const fmt = (w) => (Number.isFinite(w.ratio) ? `${w.ratio.toFixed(2)}:1  (worst: ${w.preset})` : 'n/a');
  const lines = [
    `Semantic token audit — catalog version ${catalog.version}`,
    ``,
    `PRESENCE  success/warning (+foreground), both modes: ${present}/${total}`,
    ...(missing.length ? [`  missing:`, ...missing.map((m) => `    - ${m}`)] : []),
    ``,
    `CONTRAST  badge tone ink vs 18% tint over background (WCAG AA = ${AA}:1)`,
    `  positive (success): ${fmt(worst.success)}`,
    `  warning  (warning): ${fmt(worst.warning)}`,
    ...(failures.length ? [`  BELOW AA:`, ...failures.map((f) => `    - ${f}`)] : [`  all ${total * 2} chips ≥ AA ✓`]),
    ``,
  ];
  return { present, total, missing, failures, worst, report: lines.join('\n') };
}

// exported for the value-authoring helper so contrast is judged by ONE implementation
export { parseColor, mixOklab, compositeOver, contrastRatio, badgeContrast, srgbToOklab, oklabToSrgb, run };

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const { present, total, failures, report } = run();
  console.log(report);
  if (process.argv.includes('--check')) {
    const ok = present === total && failures.length === 0;
    if (!ok) {
      console.error('✗ semantic token audit FAILED');
      process.exit(1);
    }
    console.log('✓ semantic token audit passed');
  }
}
