// Public entry for `plantasia.space-design/theme` — the framework-agnostic theme catalog the
// library owns (moved out of the backend `theme-config` endpoint; see
// planning/theme-architecture/PLAN.md). NO React, NO DOM, NO fetch here — just the typed baked
// catalog + the pure resolver. The per-app engine reads these and applies the vars to the DOM.
//
// The live theme is the catalog the dashboard publishes, fetched with `loadThemeCatalog` (which
// throws rather than fall back). The baked `themeCatalog` is the generated seed the backend starts
// from — apps must not paint from it.

export { themeCatalog, THEME_CATALOG_VERSION } from './catalog';

export type {
  DesignThemeCatalog,
  DesignThemePreset,
  DesignThemeStyle,
  DesignFontItem,
  DesignFontSelection,
  DesignFontSelections,
  ThemeMode,
} from './types';

export {
  DEFAULT_THEME_PRESET_ID,
  getPreset,
  resolvePresetUid,
  getCatalogFonts,
  getStyle,
  buildThemeVars,
  buildBrandVars,
  buildFontVars,
  buildFontCss,
  fontPreviewFamily,
  THEME_FONTS_STYLE_ID,
  resolveThemeFonts,
  resolvePreset,
  presetColors,
  themeRefColors,
} from './resolver';
export type { ResolvedTheme } from './resolver';

export { loadThemeCatalog, ThemeCatalogError } from './loader';
export type { LoadThemeCatalogOptions } from './loader';
