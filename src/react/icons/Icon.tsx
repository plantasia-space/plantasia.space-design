import * as React from 'react';
import { cn } from '../utils';
import {
  ICON_BASE_URL,
  ICON_MANIFEST_VERSION,
  ICON_MANIFEST_PATH,
  type IconName,
} from './manifest.generated';
import { normalizeSvg } from './svg-transform';
import { resolveIconUrl, type LiveIconManifest } from './icon-resolve';

// Runtime-resolved icon. Resolves a name to its CDN path, fetches the
// SVG once (module-cached), and inlines it so `currentColor` themes it via CSS
// `color`. Because the bytes are fetched live, replacing an icon on the CDN
// updates every page — no app republish. This is a client component by nature
// (fetch + state).
//
// Live name→path (the dashboard is the source of truth): the IconProvider fetches
// the CDN manifest and the <Icon> resolves a name's path from THAT (preferring it
// over the build-time baked map). So an icon ADDED from the dashboard — a brand-new
// name — renders everywhere with no app republish; the baked map is only the
// offline / first-paint fallback. (`name` is therefore a known-icon hint, not a
// hard allowlist — an unknown name renders an empty placeholder, never throws.)
//
// Cache-busting: SVGs are served with a CDN/browser TTL, so a replaced
// icon would otherwise keep showing the stale bytes until the cache expires. The
// manifest is refetched (uncached) for its live `version`, and each SVG URL carries
// `?v=<version>`. The backend stamps the version on every publish, so a republish
// yields a new key that bypasses every cache immediately.

type IconConfig = { baseUrl: string; version: string; live: LiveIconManifest | null };
const IconConfigContext = React.createContext<IconConfig>({
  baseUrl: ICON_BASE_URL,
  version: ICON_MANIFEST_VERSION,
  live: null,
});

export function IconProvider({
  baseUrl = ICON_BASE_URL,
  children,
}: {
  baseUrl?: string;
  children: React.ReactNode;
}) {
  // Start from the build-time version + baked map, then override with the live
  // manifest. The fetch is cache-busted + `no-store` so neither the version nor the
  // name→path map lags the CDN.
  const [manifest, setManifest] = React.useState<{ version: string; live: LiveIconManifest | null }>({
    version: ICON_MANIFEST_VERSION,
    live: null,
  });

  React.useEffect(() => {
    let active = true;
    fetch(`${baseUrl}${ICON_MANIFEST_PATH}?t=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((m) => {
        if (!active || !m) return;
        const version = typeof m.version === 'string' && m.version ? m.version : ICON_MANIFEST_VERSION;
        const live: LiveIconManifest | null =
          m.icons && typeof m.icons === 'object'
            ? { iconPrefix: typeof m.iconPrefix === 'string' ? m.iconPrefix : '/assets/icons', icons: m.icons }
            : null;
        setManifest({ version, live });
      })
      .catch(() => {
        /* offline / CORS — keep the build-time version + baked map */
      });
    return () => {
      active = false;
    };
  }, [baseUrl]);

  const value = React.useMemo<IconConfig>(
    () => ({ baseUrl, version: manifest.version, live: manifest.live }),
    [baseUrl, manifest.version, manifest.live],
  );
  return <IconConfigContext.Provider value={value}>{children}</IconConfigContext.Provider>;
}

const svgCache = new Map<string, Promise<string>>();

function loadSvg(url: string): Promise<string> {
  let p = svgCache.get(url);
  if (!p) {
    p = fetch(url)
      .then((r) => {
        if (!r.ok) throw new Error(`icon fetch ${url} -> ${r.status}`);
        return r.text();
      })
      .then(normalizeSvg)
      .catch((err) => {
        // Evict on failure so a transient error (offline, CORS not yet applied)
        // can retry on the next mount instead of caching the rejection forever.
        svgCache.delete(url);
        throw err;
      });
    svgCache.set(url, p);
  }
  return p;
}

export interface IconProps extends Omit<React.HTMLAttributes<HTMLSpanElement>, 'children'> {
  /** A baked icon name (autocompleted) OR any name published to the CDN manifest since the last
   *  build — the live manifest resolves it. An unknown name renders an empty placeholder. */
  name: IconName | (string & {});
  /** Accessible label. Omit for decorative icons (rendered aria-hidden). */
  title?: string;
}

export function Icon({ name, title, className, ...rest }: IconProps) {
  const { baseUrl, version, live } = React.useContext(IconConfigContext);
  // Resolve via the live CDN manifest first (dashboard-published icons need no republish), falling
  // back to the baked map; an unresolved name yields null → empty placeholder, never a throw.
  const url = resolveIconUrl(name, { baseUrl, version, live });
  const [html, setHtml] = React.useState<string | null>(null);

  React.useEffect(() => {
    // A name that resolves nowhere renders the empty placeholder, not the icon it showed before.
    if (!url) {
      setHtml(null);
      return;
    }
    let active = true;
    loadSvg(url).then(
      (svg) => active && setHtml(svg),
      () => active && setHtml(null),
    );
    return () => {
      active = false;
    };
  }, [url]);

  const a11y = title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': true };
  // The same object while the markup is the same: React re-applies innerHTML whenever this object
  // changes, so a fresh one per render would re-insert the SVG (and restyle around it) every render.
  const inner = React.useMemo(() => (html ? { __html: html } : undefined), [html]);

  return (
    <span
      data-icon={name}
      className={cn('ps-icon inline-flex shrink-0 size-[var(--button-icon-size,1rem)] [&>svg]:size-full', className)}
      {...a11y}
      {...rest}
      dangerouslySetInnerHTML={inner}
    />
  );
}
