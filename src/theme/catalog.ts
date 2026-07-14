// The baked default catalog (presets + fonts), shipped with the package. Single source of truth.
// Kept in its own module so both index.ts and loader.ts import it without a circular barrel import.
import catalogJson from './catalog.generated.json';
import type { DesignThemeCatalog } from './types';

export const themeCatalog: DesignThemeCatalog = catalogJson as unknown as DesignThemeCatalog;

/** Catalog version string — use in cache keys / CDN cache-busting. */
export const THEME_CATALOG_VERSION: string = themeCatalog.version;
