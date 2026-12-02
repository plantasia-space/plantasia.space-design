import { useEffect, useState } from 'react';

import { buildThemeVars, getCatalogFonts, loadThemeCatalog } from '../../src/theme/index.ts';

// Theme + font picker plugged into the PACKAGE's own theme module — the single source of truth
// every app now consumes. Previously this panel forked `buildThemeVars` + a CLEARABLE_VARS
// list and fetched the deprecated `GET /v1/system/design/theme-config` backend endpoint, so the
// playground could drift from what apps actually render. It now imports the lib resolver directly:
//
//   loadThemeCatalog({ baseUrl }) → the catalog the dashboard publishes to the herbarium CDN (the
//       only theme source; the dev CDN here unless VITE_HERBARIUM_BASE says otherwise). buildThemeVars(style, roundedCorners, frameBorderWidth) expands a
//       preset's light/dark style into the full extended CSS var set, honoring border/sidebar tokens,
//       the composed `--shadow-*` scale, `--frame-border-width`, and `--tracking-normal`.
//
// One resolver, no duplication — visual QA here matches the apps by construction.

// Vars the lib resolver can emit, cleared before each apply so a switch never leaks stale values.
// Mirrors clearThemeStyle in root's design-settings-applier.tsx (kept in sync manually).
// The dashboard publishes the theme catalog to the herbarium CDN; the playground reads dev's.
const HERBARIUM_BASE = import.meta.env.VITE_HERBARIUM_BASE || 'https://dev-herbarium.plantasia.space';

const CLEARABLE_VARS = [
  '--background', '--foreground', '--card', '--card-foreground',
  '--popover', '--popover-foreground', '--primary', '--primary-foreground',
  '--secondary', '--secondary-foreground', '--muted', '--muted-foreground',
  '--accent', '--accent-foreground', '--destructive', '--destructive-foreground',
  '--border', '--border-2', '--input', '--highlight',
  '--chart-1', '--chart-2', '--chart-3', '--chart-4', '--chart-5',
  '--sidebar', '--sidebar-foreground', '--sidebar-primary', '--sidebar-primary-foreground',
  '--sidebar-accent', '--sidebar-accent-foreground', '--sidebar-border', '--sidebar-highlight',
  '--success', '--success-foreground', '--warning', '--warning-foreground',
  '--shadow-color', '--shadow-opacity', '--shadow-blur', '--shadow-spread',
  '--shadow-offset-x', '--shadow-offset-y',
  '--shadow-2xs', '--shadow-xs', '--shadow-sm', '--shadow', '--shadow-md',
  '--shadow-lg', '--shadow-xl', '--shadow-2xl',
  '--frame-border-width', '--tracking-normal',
  // Raw spacing/letter-spacing tokens the resolver also emits as --<key> (--spacing is the
  // Tailwind v4 scale base, so a leak shifts layout app-wide) — always clear both.
  '--letter-spacing', '--spacing',
  '--radius', '--blur-bg', '--bottom-bar-bg',
  // Entity colours are per preset and mode.
  '--ps-entity-orbiter', '--ps-entity-track', '--ps-entity-world', '--ps-entity-clip', '--ps-entity-collection',
];

const root = () => document.documentElement;

function applyThemeVars(vars) {
  for (const key of CLEARABLE_VARS) root().style.removeProperty(key);
  for (const [key, value] of Object.entries(vars)) {
    if (value) root().style.setProperty(key, value);
  }
}

function applyFontLink(id, url) {
  const existing = document.getElementById(id);
  // Catalog data is remote: only stylesheet URLs from the trusted font host
  // make it into <head>.
  if (url && !url.startsWith('https://fonts.googleapis.com/')) url = undefined;
  if (!url) {
    existing?.remove();
    return;
  }
  if (existing) {
    if (existing.href !== url) existing.href = url;
    return;
  }
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}

// Mirrors applyFonts in design-settings-applier.tsx, but resets both sides
// before applying so a font that disappears (preset without a body font) can't
// leak stale vars across selections.
function applyFonts({ title, body }) {
  for (const v of ['--font-sans', '--font-serif', '--font-mono', '--font-title']) root().style.removeProperty(v);
  if (body?.family) {
    root().style.setProperty('--font-sans', body.family);
    root().style.setProperty('--font-serif', body.family);
    root().style.setProperty('--font-mono', body.family);
  }
  if (title?.family) root().style.setProperty('--font-title', title.family);
  applyFontLink('design-font-link-title', title?.importUrl);
  applyFontLink('design-font-link-body', body?.importUrl && body.importUrl !== title?.importUrl ? body.importUrl : undefined);
}

const selectStyle = {
  font: '0.8rem var(--font-mono)',
  background: 'var(--background)',
  color: 'var(--foreground)',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  padding: '0.3rem 0.4rem',
};

export function ThemePanel({ dark }) {
  const [themes, setThemes] = useState([]);
  const [fonts, setFonts] = useState([]);
  const [themeId, setThemeId] = useState('');
  const [titleFontId, setTitleFontId] = useState('');
  const [bodyFontId, setBodyFontId] = useState('');
  const [status, setStatus] = useState('loading…');

  useEffect(() => {
    let active = true;
    setStatus('loading…');
    (async () => {
      try {
        const catalog = await loadThemeCatalog({ baseUrl: HERBARIUM_BASE });
        const presets = (catalog.presets ?? []).filter((p) => p?.id && p?.styles);
        if (!presets.length) throw new Error('no presets in catalog');
        if (!active) return;
        setThemes(presets);
        setFonts(getCatalogFonts(catalog));
        setStatus(`${presets.length} themes · catalog v${catalog.version} from ${HERBARIUM_BASE.replace(/^https?:\/\//, "")}`);
      } catch (err) {
        if (!active) return;
        setThemes([]);
        setFonts([]);
        setStatus(`failed: ${err.message}`);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Resolve + apply whenever selection or mode changes — theme fonts apply with
  // the preset; manual picks win over theme fonts (same precedence as root).
  useEffect(() => {
    const preset = themes.find((p) => p.id === themeId);
    if (!preset) {
      applyThemeVars({});
      applyFonts({});
      return;
    }
    const style = preset.styles?.[dark ? 'dark' : 'light'] ?? {};
    applyThemeVars(buildThemeVars(style, preset.roundedCorners, preset.frameBorderWidth));

    const byId = (id) => fonts.find((f) => f.id === id);
    applyFonts({
      title: byId(titleFontId) ?? byId(preset.fontTitle),
      body: byId(bodyFontId) ?? byId(preset.fontBody),
    });
  }, [themeId, titleFontId, bodyFontId, dark, themes, fonts]);

  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.75rem',
        alignItems: 'center',
        border: '1px solid var(--border)',
        borderRadius: 'var(--radius-lg)',
        padding: '0.75rem 1rem',
        marginBottom: '2.5rem',
      }}
    >
      <label style={{ font: '0.8rem var(--font-mono)' }}>
        theme{' '}
        <select value={themeId} onChange={(e) => setThemeId(e.target.value)} style={selectStyle}>
          <option value="">package defaults</option>
          {themes.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label ?? p.id}
            </option>
          ))}
        </select>
      </label>
      <label style={{ font: '0.8rem var(--font-mono)' }}>
        title font{' '}
        <select value={titleFontId} onChange={(e) => setTitleFontId(e.target.value)} style={selectStyle}>
          <option value="">from theme</option>
          {fonts.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label ?? f.id}
            </option>
          ))}
        </select>
      </label>
      <label style={{ font: '0.8rem var(--font-mono)' }}>
        body font{' '}
        <select value={bodyFontId} onChange={(e) => setBodyFontId(e.target.value)} style={selectStyle}>
          <option value="">from theme</option>
          {fonts.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label ?? f.id}
            </option>
          ))}
        </select>
      </label>
      <span style={{ font: '0.7rem var(--font-mono)', color: 'var(--muted-foreground)' }}>{status}</span>
    </div>
  );
}
