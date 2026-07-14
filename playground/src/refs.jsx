// Copyable component / section references for the dev UI kit.
//
// Goal: every component and section in the playground exposes a stable ID and a
// one-click copy button. Paste the copied block to an AI agent and it knows
// exactly which component you mean — the payload names the export, its import
// subpath, and the real source file, all read from the generated component
// manifest (src/react/components.generated.json), so the IDs can never drift
// from the source of truth.
//
// Playground-only. Not part of the published package.

import { useState } from 'react';
import manifest from '../../src/react/components.generated.json';

const COMPONENTS = manifest.components ?? {};

// ---- ref payload builders ----------------------------------------------------

// The structured, agent-pasteable block for a single component instance.
//   @psd/Button  (variant: outlineAccent, size: default)
//   import: plantasia.space-design/react
//   source: src/react/button.tsx
export function buildComponentRef({ component, variant, size, props }) {
  const entry = COMPONENTS[component];
  const qualifiers = [];
  if (variant) qualifiers.push(`variant: ${variant}`);
  if (size) qualifiers.push(`size: ${size}`);
  if (props) {
    for (const [k, v] of Object.entries(props)) qualifiers.push(`${k}: ${v}`);
  }
  const head = `@psd/${component}${qualifiers.length ? `  (${qualifiers.join(', ')})` : ''}`;
  if (!entry) {
    return `${head}\n(unknown — not found in components.generated.json)`;
  }
  return [head, `import: ${entry.subpath}`, `source: src/${entry.module}`].join('\n');
}

// A coarse pointer at one area of the kit. Sections aren't manifest entries, so
// this just names the section and where the showcase lives.
export function buildSectionRef({ id, title }) {
  return [
    `@psd-kit/${id}`,
    `section: ${stripTags(title)}`,
    `kit: plantasia.space-design/playground (src/App.jsx)`,
  ].join('\n');
}

export function isKnownComponent(name) {
  return Boolean(COMPONENTS[name]);
}

function stripTags(s) {
  return String(s).replace(/<[^>]*>/g, (m) => m.replace(/[<>]/g, ''));
}

// Section ids: use the title's lead phrase (before the first dash / colon /
// paren / comma) so they stay short and referenceable — "Knob / Slider / Param
// — live vs commit (…)" → "knob-slider-param". Pass an explicit `id` to a
// <Section> when the lead phrase would collide or read poorly.
export function slugify(s) {
  const clean = stripTags(s);
  const lead = clean.split(/[—–:(·,]/)[0].trim() || clean;
  return lead
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 32);
}

// ---- UI ----------------------------------------------------------------------

const chipBase = {
  font: '0.62rem var(--font-mono)',
  padding: '0.1rem 0.4rem',
  borderRadius: 'var(--radius-sm)',
  border: '1px solid var(--border)',
  color: 'var(--muted-foreground)',
  whiteSpace: 'nowrap',
};

export function RefChip({ children, unknown = false }) {
  return (
    <code
      style={{
        ...chipBase,
        ...(unknown ? { color: 'var(--destructive)', borderColor: 'var(--destructive)' } : null),
      }}
    >
      {children}
    </code>
  );
}

export function CopyButton({ text, title = 'Copy reference for an agent' }) {
  const [copied, setCopied] = useState(false);
  async function onCopy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1200);
    } catch {
      console.warn('[ui-kit] clipboard write failed (needs https or a user gesture)');
    }
  }
  return (
    <button
      type="button"
      onClick={onCopy}
      title={title}
      aria-label={title}
      style={{
        font: '0.62rem var(--font-mono)',
        cursor: 'pointer',
        padding: '0.1rem 0.45rem',
        borderRadius: 'var(--radius-sm)',
        border: '1px solid var(--border)',
        background: copied ? 'var(--primary)' : 'transparent',
        color: copied ? 'var(--primary-foreground)' : 'var(--muted-foreground)',
        transition: 'background 120ms, color 120ms',
      }}
    >
      {copied ? '✓ copied' : '⧉ copy id'}
    </button>
  );
}

// Component-level wrapper: a light card with an ID chip + copy button above the
// live example. `component` must match a manifest export name; an unknown name
// renders a red chip so drift is caught at a glance during dev.
export function Ref({ component, variant, size, props, label, desc, children }) {
  const known = isKnownComponent(component);
  const idText = label ?? `@psd/${component}${variant ? `@${variant}` : ''}`;
  const payload = buildComponentRef({ component, variant, size, props });
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '0.5rem',
        padding: '0.6rem',
        border: '1px dashed var(--border)',
        borderRadius: 'var(--radius-md)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
        <RefChip unknown={!known}>{idText}</RefChip>
        <CopyButton text={payload} />
        {!known ? (
          <span style={{ font: '0.6rem var(--font-mono)', color: 'var(--destructive)' }}>
            unknown id
          </span>
        ) : null}
        {desc ? (
          <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>{desc}</span>
        ) : null}
      </div>
      <div>{children}</div>
    </div>
  );
}
