// Pure icon-URL resolution, kept separate from the React <Icon> so it can be unit-tested
// offline (no DOM) and reasoned about on its own.
//
// Making icon ART live (the bytes are fetched from the CDN) left one gap: this resolver closes the
// remaining gap: it PREFERS the LIVE CDN manifest's name→path map, so an icon PUBLISHED FROM THE
// DASHBOARD (a brand-new name) resolves with NO app republish. The build-time baked map is only the
// offline / first-paint fallback used until the live manifest has loaded.
import { ICONS, type IconName } from './manifest.generated';

/** The parts of the live CDN manifest (`/assets/icons/manifest.json`) this resolver uses. */
export interface LiveIconManifest {
  iconPrefix: string;
  icons: Record<string, { path?: string }>;
}

/** Resolve an icon name to its CDN path: the live manifest first (dashboard-published icons resolve
 *  with no republish), then the baked map. Returns null when neither knows the name (the <Icon> then
 *  renders an empty placeholder rather than a broken request). */
export function resolveIconPath(name: string, live: LiveIconManifest | null): string | null {
  const liveEntry = live?.icons[name];
  if (live && liveEntry) return liveEntry.path || `${live.iconPrefix}/${name}.svg`;
  return ICONS[name as IconName]?.path ?? null;
}

/** The full cache-busted CDN URL for an icon, or null if the name resolves nowhere. */
export function resolveIconUrl(
  name: string,
  opts: { baseUrl: string; version: string; live: LiveIconManifest | null },
): string | null {
  const path = resolveIconPath(name, opts.live);
  if (!path) return null;
  return `${opts.baseUrl}${path}${opts.version ? `?v=${encodeURIComponent(opts.version)}` : ''}`;
}
