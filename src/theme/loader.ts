// Optional CDN hot-update loader for the theme catalog. Mirrors the IconProvider pattern: the
// library ships the BAKED catalog (themeCatalog) as the offline/SSR/first-paint default, and this
// loader fetches a newer versioned catalog JSON from the herbarium CDN so colors/presets can change
// WITHOUT redeploying the apps (see planning/theme-architecture/PLAN.md, decision: CDN hot-update).
//
// This is the ONLY part of the theme module that does I/O. It is framework-agnostic (global fetch),
// returns data (no DOM, no globals), and ALWAYS falls back to the baked catalog on any failure, so a
// CDN outage can never break theming. Consumers that don't want hot-updates simply import
// `themeCatalog` directly and never call this.

import { themeCatalog as bakedCatalog } from './catalog';
import type { DesignThemeCatalog } from './types';

export type LoadThemeCatalogOptions = {
  /** CDN origin, e.g. "https://herbarium.plantasia.space". When omitted, returns the baked catalog. */
  baseUrl?: string;
  /**
   * Cache-busting version. Defaults to the baked catalog version. Bump this (or the CDN's own
   * version) to force fetch past any HTTP cache — the cache key on the consumer side must include it.
   */
  version?: string;
  /** Path of the catalog artifact under baseUrl. Mirrors the icon manifest's `.ICONS/manifest.json`. */
  path?: string;
  signal?: AbortSignal;
};

const DEFAULT_PATH = '.THEMES/catalog.json';

function isCatalog(value: unknown): value is DesignThemeCatalog {
  if (!value || typeof value !== 'object') return false;
  const c = value as Partial<DesignThemeCatalog>;
  if (
    typeof c.version !== 'string' ||
    typeof c.configVersion !== 'string' ||
    !Array.isArray(c.presets) ||
    c.presets.length === 0 ||
    typeof c.fontsByVersion !== 'object' ||
    c.fontsByVersion === null
  ) {
    return false;
  }
  // The resolver reads fonts from fontsByVersion[configVersion]; reject a remote catalog whose
  // own config version points at a missing/non-array/empty font list, else it would silently
  // resolve ZERO fonts (worse than the baked fallback).
  const fonts = (c.fontsByVersion as Record<string, unknown>)[c.configVersion];
  return Array.isArray(fonts) && fonts.length > 0;
}

/**
 * Resolve the active catalog: the CDN copy if reachable and valid, else the baked default.
 * Never throws — a network/parse failure logs nothing and returns the baked catalog.
 */
export async function loadThemeCatalog(
  options: LoadThemeCatalogOptions = {}
): Promise<DesignThemeCatalog> {
  const { baseUrl, version, path = DEFAULT_PATH, signal } = options;
  if (!baseUrl || typeof fetch === 'undefined') return bakedCatalog;

  const v = version ?? bakedCatalog.version;
  const origin = baseUrl.replace(/\/+$/, '');
  const rel = path.replace(/^\/+/, '');
  const url = `${origin}/${rel}?v=${encodeURIComponent(v)}`;

  try {
    const res = await fetch(url, { signal, cache: 'no-store' });
    if (!res.ok) return bakedCatalog;
    const data: unknown = await res.json();
    if (!isCatalog(data)) return bakedCatalog;
    // Only adopt the remote catalog if it is at least as new as the baked one, so a stale/rolled-back
    // CDN copy never downgrades a freshly shipped baked catalog.
    if (data.version < bakedCatalog.version) return bakedCatalog;
    return data;
  } catch {
    return bakedCatalog;
  }
}
