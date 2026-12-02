// Loads the theme catalog the dashboard publishes to the herbarium CDN (`.THEMES/catalog.json`).
//
// That published catalog is the ONLY source of the live theme: presets, fonts and brand are edited in
// the dashboard and nowhere else. There is deliberately no fallback to the catalog baked into this
// package — a silent fallback meant a slow or failed request painted an old theme on some machines and
// the dashboard's on others. A failure throws `ThemeCatalogError`; the app must show it.
//
// This is the ONLY part of the theme module that does I/O. It is framework-agnostic (global fetch)
// and returns data (no DOM, no globals).

import type { DesignThemeCatalog } from './types';

export type LoadThemeCatalogOptions = {
  /** CDN origin, e.g. "https://herbarium.plantasia.space". Required. */
  baseUrl?: string;
  /** Optional cache-busting query value. The published object is served `no-cache`, so it is not needed. */
  version?: string;
  /** Path of the catalog artifact under baseUrl. Mirrors the icon manifest's `.ICONS/manifest.json`. */
  path?: string;
  signal?: AbortSignal;
};

const DEFAULT_PATH = '.THEMES/catalog.json';

/** The published theme catalog could not be loaded. `url` is what was requested. */
export class ThemeCatalogError extends Error {
  readonly url: string | null;
  readonly cause: unknown;
  constructor(message: string, url: string | null = null, options?: { cause?: unknown }) {
    super(url ? `Theme catalog: ${message} (${url})` : `Theme catalog: ${message}`);
    this.name = 'ThemeCatalogError';
    this.url = url;
    this.cause = options?.cause;
  }
}

function catalogProblem(value: unknown): string | null {
  if (!value || typeof value !== 'object') return 'not a JSON object';
  const c = value as Partial<DesignThemeCatalog>;
  if (typeof c.version !== 'string') return 'missing version';
  if (typeof c.configVersion !== 'string') return 'missing configVersion';
  if (!Array.isArray(c.presets) || c.presets.length === 0) return 'no presets';
  if (typeof c.fontsByVersion !== 'object' || c.fontsByVersion === null) return 'missing fontsByVersion';
  // The resolver reads fonts from fontsByVersion[configVersion]; an empty list would resolve no fonts.
  const fonts = (c.fontsByVersion as Record<string, unknown>)[c.configVersion];
  if (!Array.isArray(fonts) || fonts.length === 0) return `no fonts for configVersion ${c.configVersion}`;
  return null;
}

/** Fetch the published catalog. Throws `ThemeCatalogError` on any failure — never substitutes another. */
export async function loadThemeCatalog(
  options: LoadThemeCatalogOptions = {}
): Promise<DesignThemeCatalog> {
  const { baseUrl, version, path = DEFAULT_PATH, signal } = options;
  if (!baseUrl) throw new ThemeCatalogError('no herbarium base URL configured');
  if (typeof fetch === 'undefined') throw new ThemeCatalogError('fetch is not available');

  const origin = baseUrl.replace(/\/+$/, '');
  const rel = path.replace(/^\/+/, '');
  const url = `${origin}/${rel}${version ? `?v=${encodeURIComponent(version)}` : ''}`;

  let res: Response;
  try {
    res = await fetch(url, { signal, cache: 'no-store' });
  } catch (cause) {
    throw new ThemeCatalogError('request failed', url, { cause });
  }
  if (!res.ok) throw new ThemeCatalogError(`HTTP ${res.status}`, url);
  let data: unknown;
  try {
    data = await res.json();
  } catch (cause) {
    throw new ThemeCatalogError('response is not JSON', url, { cause });
  }
  const problem = catalogProblem(data);
  if (problem) throw new ThemeCatalogError(problem, url);
  return data as DesignThemeCatalog;
}
