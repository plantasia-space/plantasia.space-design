// Pure theme resolver — settings/selection + catalog -> CSS custom-property map + font selections.
// NO DOM, NO fetch, NO global state: deterministic for a given input, SSR-safe. The per-app engine
// (ps-root applier, EW studioTheme, orbiters studio) calls this, then writes the vars to a target
// element. Ported from ps-root's design-resolver.ts / design-catalog.ts so it is a drop-in
// replacement; adapted to the catalog's raw `styles.light|dark` shape (no `variants[]`).

import type {
  DesignFontItem,
  DesignFontSelection,
  DesignFontSelections,
  DesignThemeCatalog,
  DesignThemePreset,
  DesignThemeStyle,
  ThemeMode,
} from './types';

export const DEFAULT_THEME_PRESET_ID = 'ps-default';

// ── catalog accessors ────────────────────────────────────────────────────────
/**
 * Resolve a preset by its permanent `uid` OR its legacy slug `id`. Stored references should use
 * `uid`, but existing data (and the renamable slug) still resolve via the `id` fallback — so
 * renaming a preset's slug never orphans a stored selection.
 */
export function getPreset(
  catalog: DesignThemeCatalog,
  uidOrId: string | undefined
): DesignThemePreset | undefined {
  if (!uidOrId) return undefined;
  return (
    catalog.presets.find((p) => p.uid === uidOrId) ??
    catalog.presets.find((p) => p.id === uidOrId)
  );
}

/** The permanent identifier to PERSIST for a given uid-or-slug selection (always the uid). */
export function resolvePresetUid(
  catalog: DesignThemeCatalog,
  uidOrId: string | undefined
): string | undefined {
  return getPreset(catalog, uidOrId)?.uid;
}
/** The font list the resolver matches against (latest config version). */
export function getCatalogFonts(catalog: DesignThemeCatalog): DesignFontItem[] {
  return catalog.fontsByVersion[catalog.configVersion] ?? [];
}
/**
 * The preset's style block for a mode.
 *
 * Asking for DARK never falls back to the light block. The old order
 * (`styles[mode] ?? styles.light ?? styles.dark`) put LIGHT ahead of dark for every lookup, so a
 * preset that defines only a light block answered a dark request with light values — and callers
 * paint these as INLINE custom properties on the element, which outrank every class rule. That is
 * how a page asking for dark ended up permanently white with no way to take it back off. Returning
 * undefined instead leaves the stock tokens in place, and those now default to dark.
 *
 * Light keeps a cross-mode fallback: a light request landing on a dark-only preset is unusual, and
 * dark is the safe direction to fail in.
 */
export function getStyle(preset: DesignThemePreset, mode: ThemeMode): DesignThemeStyle | undefined {
  if (mode === 'dark') return preset.styles?.dark;
  return preset.styles?.light ?? preset.styles?.dark;
}

// Compose the 8-level box-shadow scale from a preset's shadow tokens (shadow-color/opacity/blur/
// spread/offset-x/offset-y), mirroring the shadcn/tweakcn scale in tokens.css. color-mix applies
// the opacity to any color format (hex/hsl/oklch). Returns {} when no shadow-color is set.
function composeShadowScale(style: DesignThemeStyle): Record<string, string> {
  const color = style['shadow-color'];
  if (!color) return {};
  const ox = style['shadow-offset-x'] || '0px';
  const oy = style['shadow-offset-y'] || '0px';
  const blur = style['shadow-blur'] || '0px';
  const spread = style['shadow-spread'] || '0px';
  // When a preset sets shadow-color but no shadow-opacity, the color carries its own alpha (e.g.
  // rgba(…,0.25)) — default opacity to 1 so the shadow shows; an explicit "0" still means no shadow.
  const opacity = 'shadow-opacity' in style ? (parseFloat(style['shadow-opacity']) || 0) : 1;
  const ink = (op: number) => `color-mix(in srgb, ${color} ${Math.max(0, Math.min(100, op * 100)).toFixed(2)}%, transparent)`;
  const base = (op: number) => `${ox} ${oy} ${blur} ${spread} ${ink(op)}`;
  const layer = (y: string, b: string) => `${ox} ${y} ${b} -1px ${ink(opacity)}`;
  return {
    '--shadow-2xs': base(opacity * 0.5),
    '--shadow-xs': base(opacity * 0.5),
    '--shadow-sm': `${base(opacity)}, ${layer('1px', '2px')}`,
    '--shadow': `${base(opacity)}, ${layer('1px', '2px')}`,
    '--shadow-md': `${base(opacity)}, ${layer('2px', '4px')}`,
    '--shadow-lg': `${base(opacity)}, ${layer('4px', '6px')}`,
    '--shadow-xl': `${base(opacity)}, ${layer('8px', '10px')}`,
    '--shadow-2xl': base(opacity * 2.5),
  };
}

// ── buildThemeVars (identical contract to ps-root) ───────────────────────────
// theme style object -> CSS custom property map ready to apply to a target element.
export function buildThemeVars(
  style: DesignThemeStyle | undefined,
  frameBorderWidth?: number
): Record<string, string> {
  if (!style) return {};
  const vars: Record<string, string> = {};

  // Border tokens are theme-controlled: `border` and `sidebar-border` that a preset sets now
  // override their tokens.css base (sidebar-border in particular was authored by all 42 presets but
  // previously dropped). Note: `--border-2` (the brand frame accent) is NOT preset-authored — it is
  // a global brand primitive (--xplorer-col-*) applied once at :root by buildBrandVars, and presets
  // deliberately leave the frame accent brand-global. The loop below still emits any key a preset
  // sets, so a preset COULD override it, but none do. Only font-* are skipped here — they're resolved
  // separately by resolveThemeFonts(), not emitted as CSS vars.
  const shouldSkip = (key: string) => key.startsWith('font-');

  for (const [key, value] of Object.entries(style)) {
    if (!value || shouldSkip(key)) continue;
    if (key === 'radius') {
      vars['--radius'] = value;
      continue;
    }
    // shadow-* are INPUTS — composed into the --shadow-* scale below, not emitted raw.
    if (key.startsWith('shadow-')) continue;
    vars[`--${key}`] = value;
  }

  // Per-theme shadows: compose the 8-level --shadow-* scale from the preset's shadow
  // tokens, matching the static scale's shadcn/tweakcn format. Only when a shadow-color is set —
  // otherwise the library's static (flat) scale in tokens.css stands.
  Object.assign(vars, composeShadowScale(style));

  if (style.background && !style['blur-bg']) vars['--blur-bg'] = style.background;
  if (style.background && !style['bottom-bar-bg']) vars['--bottom-bar-bg'] = style.background;
  if (style.background && !style.popover) vars['--popover'] = style.background;
  if (style.foreground && !style['popover-foreground']) vars['--popover-foreground'] = style.foreground;

  // Sidebar surface follows the main background/foreground BY DEFAULT, but a preset that authored
  // its own sidebar / sidebar-foreground now wins (honor the token, fall back to bg/fg).
  if (!style.sidebar && style.background) vars['--sidebar'] = style.background;
  if (!style['sidebar-foreground'] && style.foreground) vars['--sidebar-foreground'] = style.foreground;

  // Corner radius has ONE source of truth — the per-mode `radius` token (emitted as --radius above).
  // The legacy preset-level `roundedCorners` px field was retired (all 42 presets carry a
  // radius token, so the old fallback was dead).

  // Frame/border thickness — the preset-level frameBorderWidth becomes a real theme var
  // so apps/components consume one shared `--frame-border-width` instead of an app-private copy
  // (orbiters' --orbiters-frame-border-width). Brand depth comes from borders, so this is live.
  if (typeof frameBorderWidth === 'number') {
    // Clamp to a sane range (matches the orbiter UI's 0–12 control) so a stray catalog value like
    // 44 can't emit an absurd border. Data outliers tracked during a token-simplify pass.
    vars['--frame-border-width'] = `${Math.max(0, Math.min(frameBorderWidth, 12))}px`;
  }

  // letter-spacing → --tracking-normal: base.css applies `letter-spacing: var(--tracking-normal)`
  // globally, so map the catalog token onto it (the bare --letter-spacing var is consumed by nothing).
  if (style['letter-spacing']) vars['--tracking-normal'] = style['letter-spacing'];

  return vars;
}

// ── brand ─────────────────────────────────────────────────────────────────────
/**
 * Build :root CSS custom properties from the catalog's GLOBAL brand record — the brand primitives
 * (--xplorer-col-1/2). The entity colours are per preset and come through buildThemeVars. Apps apply these once at :root (NOT per
 * preset); they sit beneath the per-theme semantic tokens. Returns {} when no brand is present.
 */
export function buildBrandVars(brand?: Record<string, string>): Record<string, string> {
  const vars: Record<string, string> = {};
  if (!brand) return vars;
  for (const [key, value] of Object.entries(brand)) {
    if (value) vars[`--${key}`] = value;
  }
  return vars;
}

// ── font resolution (ported from design-catalog.ts) ──────────────────────────
const normalizeFamily = (value?: string) =>
  value ? value.toLowerCase().replace(/['"]/g, '').replace(/\s+/g, ' ').trim() : '';
const extractPrimaryFamily = (value?: string) =>
  value ? normalizeFamily(value.split(',')[0] ?? '') : '';

function resolveFontByFamily(fonts: DesignFontItem[], family?: string): DesignFontItem | undefined {
  if (!family) return undefined;
  const normalized = normalizeFamily(family);
  const primary = extractPrimaryFamily(family);
  return fonts.find((font) => {
    const familyMatch = normalizeFamily(font.family);
    const idMatch = normalizeFamily(font.id);
    const labelMatch = normalizeFamily(font.label);
    return (
      familyMatch === normalized ||
      familyMatch === primary ||
      idMatch === normalized ||
      idMatch === primary ||
      labelMatch === normalized ||
      labelMatch === primary
    );
  });
}
const toFontSelection = (font?: DesignFontItem): DesignFontSelection | undefined =>
  font
    ? { id: font.id, label: font.label, family: font.family, importUrl: font.importUrl, weights: font.weights }
    : undefined;

/** Title + body fonts declared by a preset, resolved against the font catalog. */
export function resolveThemeFonts(
  preset: DesignThemePreset,
  fonts: DesignFontItem[],
  mode: ThemeMode
): DesignFontSelections | undefined {
  const style = getStyle(preset, mode);
  const fallbackStyle = mode === 'light' ? preset.styles?.dark : preset.styles?.light;

  const themeSans = style?.['font-sans'] ?? fallbackStyle?.['font-sans'];
  const themeSerif = style?.['font-serif'] ?? fallbackStyle?.['font-serif'];
  const themeTitle = style?.['font-title'] ?? fallbackStyle?.['font-title'];

  const fallbackBodyFamily = preset.fontBody ?? preset.fontFamily;
  const fallbackTitleFamily = preset.fontTitle ?? preset.fontBody ?? preset.fontFamily;

  const bodyFont =
    resolveFontByFamily(fonts, themeSans) ?? resolveFontByFamily(fonts, fallbackBodyFamily);
  const titleFont =
    resolveFontByFamily(fonts, themeTitle) ??
    resolveFontByFamily(fonts, themeSerif) ??
    resolveFontByFamily(fonts, fallbackTitleFamily) ??
    bodyFont;

  if (!bodyFont && !titleFont) return undefined;
  return {
    ...(titleFont ? { title: toFontSelection(titleFont) } : {}),
    ...(bodyFont ? { body: toFontSelection(bodyFont) } : {}),
  };
}

const FONT_KEYS = ['font-sans', 'font-serif', 'font-mono', 'font-title'] as const;

/**
 * The four font CSS vars exactly as the preset's style declares them for `mode` (the other mode's
 * value when this one leaves a key out). These are the dashboard's Typography fields, written
 * straight through — the only place an app gets its font families from.
 */
export function buildFontVars(preset: DesignThemePreset, mode: ThemeMode): Record<string, string> {
  const style = getStyle(preset, mode);
  const otherStyle = mode === 'light' ? preset.styles?.dark : preset.styles?.light;
  const vars: Record<string, string> = {};
  for (const key of FONT_KEYS) {
    const value = style?.[key] ?? otherStyle?.[key];
    if (value) vars[`--${key}`] = value;
  }
  return vars;
}

const cssDeclarations = (vars: Record<string, string>) =>
  Object.entries(vars)
    .map(([key, value]) => `${key}:${value.replace(/[<>{};]/g, '')};`)
    .join('');

/**
 * The preset's fonts as one stylesheet: dark on `:root` (the resting mode) and light on
 * `:root.light`. Apps put it in a `<style id="theme-fonts">` so it sits under any inline font a
 * person picks, and switching mode needs no script.
 */
export function buildFontCss(preset: DesignThemePreset): string {
  return `:root{${cssDeclarations(buildFontVars(preset, 'dark'))}}:root.light{${cssDeclarations(buildFontVars(preset, 'light'))}}`;
}

/**
 * The CSS `font-family` a font picker renders a catalogue font's NAME in: `'<Name> Preview'`, a face
 * holding only the glyphs of that name (declared by `styles/font-previews.css`), then the font's
 * generic fallback. A picker can show every font in its own face for a couple of KB each instead of
 * downloading every family; the full family still loads only once it is picked. For any other text,
 * use the font's own `family`.
 */
export function fontPreviewFamily(family: string): string {
  const [first = '', ...rest] = family.split(',').map((part) => part.trim());
  const name = first.replace(/^['"]|['"]$/g, '');
  const generic = rest.filter((part) => !/^['"]/.test(part)).join(', ') || 'sans-serif';
  return `'${name} Preview', ${generic}`;
}

/** The id of the `<style>` element that holds `buildFontCss` output — one per document. */
export const THEME_FONTS_STYLE_ID = 'theme-fonts';

// ── top-level resolve ────────────────────────────────────────────────────────
export type ResolvedTheme = {
  /** Matched preset, or null when the id is unknown. */
  preset: DesignThemePreset | null;
  /** CSS custom property map ready to write to a target element. */
  vars: Record<string, string>;
  /** Fonts declared by the theme (before any per-app manual override). */
  fonts: DesignFontSelections | undefined;
};

/**
 * Resolve a preset id + mode against the catalog into ready-to-apply vars and fonts.
 * Returns a stable empty result for an unknown id so callers never special-case null.
 * `manualFonts` (optional) lets a consumer override title/body — manual wins (chrome use case).
 */
export function resolvePreset(
  catalog: DesignThemeCatalog,
  id: string | undefined,
  mode: ThemeMode,
  manualFonts?: DesignFontSelections
): ResolvedTheme {
  const empty: ResolvedTheme = { preset: null, vars: {}, fonts: undefined };
  if (!id) return empty;
  const preset = getPreset(catalog, id);
  if (!preset) return empty;

  const style = getStyle(preset, mode);
  const vars = buildThemeVars(style, preset.frameBorderWidth);
  const themeFonts = resolveThemeFonts(preset, getCatalogFonts(catalog), mode);

  const fonts: DesignFontSelections | undefined =
    manualFonts?.title || manualFonts?.body || themeFonts
      ? {
          title: manualFonts?.title ?? themeFonts?.title,
          body: manualFonts?.body ?? themeFonts?.body,
        }
      : undefined;

  return { preset, vars, fonts };
}

/**
 * A preset's three signature colours in a mode: its primary, secondary and ring. The colours a theme
 * picker shows beside a theme's name (the design library's `ThemeSwatches`), and what an Orbiter's
 * look paints with. A colour the preset does not set is undefined.
 */
export function presetColors(
  preset: DesignThemePreset,
  mode: ThemeMode
): { primary?: string; secondary?: string; highlight?: string } {
  const style = (getStyle(preset, mode) ?? {}) as Record<string, unknown>;
  const read = (key: string) => {
    const value = style[key];
    return typeof value === 'string' ? value : undefined;
  };
  return { primary: read('primary'), secondary: read('secondary'), highlight: read('highlight') };
}

/**
 * The three colours a look's theme reference (`"<preset>::<light|dark>"`, as an Orbiter's look
 * keeps it) resolves to: its {@link presetColors}. An unknown preset falls back to the default one,
 * then to the catalog's first.
 */
export function themeRefColors(
  catalog: DesignThemeCatalog,
  ref: string | undefined
): { primary?: string; secondary?: string; highlight?: string } {
  const [presetId, variant] = typeof ref === 'string' ? ref.split('::') : [];
  const preset =
    (presetId && getPreset(catalog, presetId)) || getPreset(catalog, DEFAULT_THEME_PRESET_ID) || catalog.presets[0];
  return preset ? presetColors(preset, variant === 'light' ? 'light' : 'dark') : {};
}
