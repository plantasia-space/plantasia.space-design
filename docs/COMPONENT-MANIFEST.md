# Component manifest (the self-describing layer)

This package describes **itself** in machine-readable form, so a CLI, a code
generator, or an AI agent can discover what components exist and how to use them
without reading the source. It is the component counterpart to the icon
manifest — same idea (generated, never hand-edited), different subject:

| Manifest | Subject | Source of truth | Generator |
|---|---|---|---|
| `src/react/icons/manifest.json` → `manifest.generated.ts` | which **icons** exist (path, color mode, tags) | the published CDN manifest | `scripts/generate-icons.mjs` |
| **`src/react/components.generated.{json,ts}`** | which **components** exist (slot, variants, props, composition) | the **TypeScript component sources** | `scripts/generate-components.mjs` |

## What it contains

For every public component exported from `src/react/index.ts` and
`src/react/arrow/index.ts`:

- **`slot`** — the `data-slot` attribute already on the component's root JSX (its
  stable runtime identifier).
- **`variants`** — string-literal-union props with their `options` and (where a
  CVA `defaultVariants` exists) the `default`. This captures **both**
  `cva` axes (`variant`, `size`) **and** inline unions (`variant?: 'line' | 'segmented'`),
  because the TypeScript checker resolves both to the same thing.
- **`props`** — the props **this package declares** (e.g. `asChild`, the arrow
  controls' `min`/`max`/`step`/`colors`), with kind, type, and JSDoc.
  Inherited DOM / Radix passthrough props are **not** listed one by one.
- **`forwardsTo`** — the intrinsic element (`button`, `div`) or Radix primitive
  (`TabsPrimitive.Root`) the component spreads its remaining props onto. That's
  where the inherited props come from.
- **`compoundGroups`** — modules that export more than one component (the
  composition families: `Card` → `CardHeader` → `CardTitle` …). Combine with the
  `slot` prefixes to reconstruct how parts nest.

## Consuming it

```ts
// Typed, in-repo:
import { componentManifest, COMPONENT_NAMES, type ComponentMeta } from 'plantasia.space-design/components';

// Language-agnostic, for a CLI / non-TS tool:
import manifest from 'plantasia.space-design/components.json' with { type: 'json' };
```

It is a **separate entry point** — importing a component (`Button`) never pulls
the manifest into your bundle, and importing the manifest never pulls in React.

## ⚠️ Keeping it up to date — the rule

**The generated files are derived from the source. After you add, rename, or
change a component (its exports, `data-slot`, variant options, or own props),
regenerate:**

```sh
npm run components:generate
```

You normally don't have to remember: **`npm run build` runs it automatically**
(and `prepublishOnly` runs the build), so a published package is always current.
The manual command is only for refreshing the committed files in a PR so reviewers
see the manifest diff alongside the component change.

To verify nothing is stale (e.g. in CI), without writing:

```sh
npm run components:check   # exits non-zero if the committed manifest is out of date
```

**Never hand-edit `components.generated.json` or `components.generated.ts`** —
they carry an AUTO-GENERATED header and any manual change is overwritten on the
next build. To change what's in the manifest, change the component source (or the
generator).

## What's honest about it

The generator only records what it can read reliably from the types: slots,
string-literal variant axes, package-owned props, and the passthrough target. It
deliberately does **not** invent a full prop list for Radix-wrapped components —
those props live upstream and are summarized by `forwardsTo`. A handful of thin
wrappers (e.g. `Toaster`, `FormField`) carry no slot/variants/own-props because
they forward entirely to a wrapped library; that absence is accurate, not a gap.
