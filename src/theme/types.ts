// Theme catalog types — the typed contract for the preset + font catalog that the
// design library owns (moved out of the backend; see planning/theme-architecture/PLAN.md).
// These describe the RAW authoring shape (styles.light / styles.dark), which is also the
// shape the generated catalog ships and the resolver consumes.

/**
 * A map of design-token name → CSS value for one mode (light or dark).
 * The 38 core color tokens are present in every preset; 8 tokens are OPTIONAL and may be
 * absent per preset/mode — `radius`, the six `shadow-*`, `letter-spacing`. (`spacing` was retired
 * — it was inert and clashed with Tailwind's `--spacing()`.)
 * Consumers must fall back to the library base tokens when a token is absent (Phase 0
 * measured 4 distinct light shapes / 6 distinct dark shapes across the 42 presets).
 */
export type DesignThemeStyle = Record<string, string>;

/** One named theme preset (e.g. "ps-default"), in its raw authoring shape. */
export type DesignThemePreset = {
  /**
   * PERMANENT, rename-proof identifier — the stable key consumers store (user-settings,
   * EW descriptors) and resolve by. Frozen at the preset's original slug, so existing stored
   * references never break. NEVER change a uid once shipped; rename `id`/`label` freely instead.
   */
  uid: string;
  /**
   * Human-facing slug, e.g. "ps-default". Injected by the generator from the source map key.
   * RENAMABLE — lookups fall back to `id` for legacy stored references, but new writes use `uid`.
   */
  id: string;
  label: string;
  frameBorderWidth?: number;
  /** Default font family string, e.g. "'Lato', sans-serif". */
  fontFamily?: string;
  /** Body font id (matches a DesignFontItem.id), e.g. "lato". */
  fontBody?: string;
  /** Title font id (matches a DesignFontItem.id), e.g. "orbit". */
  fontTitle?: string;
  styles: {
    light?: DesignThemeStyle;
    dark?: DesignThemeStyle;
  };
};

/** A selectable font from the catalog. */
export type DesignFontItem = {
  id: string;
  label: string;
  family: string;
  importUrl?: string;
  weights?: string[];
  description?: string;
  category?: string;
};

/** A resolved font choice (subset of DesignFontItem) for title/body. */
export type DesignFontSelection = {
  id: string;
  label: string;
  family: string;
  importUrl?: string;
  weights?: string[];
};

export type DesignFontSelections = {
  title?: DesignFontSelection;
  body?: DesignFontSelection;
};

/** The whole shipped catalog: the typed artifact consumers read instead of calling the backend. */
export type DesignThemeCatalog = {
  /** Catalog version string, used for cache-busting (cache keys, future CDN ?v=). */
  version: string;
  /** Backend "latest" config version this catalog corresponds to ("1.1"). */
  configVersion: string;
  /** All presets, in source order (first = DEFAULT_THEME_PRESET_ID). */
  presets: DesignThemePreset[];
  /** Fonts by backend version; the resolver uses the latest (configVersion). */
  fontsByVersion: Record<string, DesignFontItem[]>;
  /**
   * GLOBAL brand record — a flat map of CSS-var-name (no leading `--`) → value, e.g.
   * { 'xplorer-col-1': '#fff' }. NOT per-preset. Apply with `buildBrandVars()` at :root. Optional so
   * older catalogs (no brand) still validate. The entity colours (`ps-entity-*`) are not brand: each
   * preset carries its own in `styles.light` / `styles.dark`, emitted by `buildThemeVars`.
   */
  brand?: Record<string, string>;
};

export type ThemeMode = "light" | "dark";
