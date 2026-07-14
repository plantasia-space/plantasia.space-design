// Public entry for `plantasia.space-design/theme` — the framework-agnostic theme catalog the
// library owns (moved out of the backend `theme-config` endpoint; see
// planning/theme-architecture/PLAN.md). NO React, NO DOM, NO fetch here — just the typed baked
// catalog + the pure resolver. The per-app engine reads these and applies the vars to the DOM.
//
// The CDN hot-update loader is added in Phase 2 (mirrors IconProvider); until then consumers
// import the baked catalog directly.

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
  resolveThemeFonts,
  resolvePreset,
} from './resolver';
export type { ResolvedTheme } from './resolver';

export { loadThemeCatalog } from './loader';
export type { LoadThemeCatalogOptions } from './loader';
