# Third-party notices

## shadcn/ui

Many React components under `src/react/` started from [shadcn/ui](https://ui.shadcn.com)
sources by shadcn, licensed under the [MIT License](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md),
and were adapted for this design system (brand variants, design tokens, the `data-slot`
convention, and the generated component manifest). The original license applies to the
derived portions alongside this project's MIT license.

## tweakcn (theme presets)

A number of the presets in the theme catalog (`src/theme/source/presets.source.js`)
started from presets in [tweakcn](https://github.com/jnsahaj/tweakcn) by Sahaj Jain,
licensed under the [Apache License 2.0](https://github.com/jnsahaj/tweakcn/blob/main/LICENSE),
and were adapted for this design system (values, format, and several palettes have
diverged; some preset names and colors remain). The original license applies to the
derived portions alongside this project's MIT license.

## Lucide (icon set)

The Plantasia icon set consumed by `src/react/icons/` (served from our asset CDN) is
largely original, but 16 of its 75 icons are taken from [Lucide](https://lucide.dev)
([ISC License](https://github.com/lucide-icons/lucide/blob/main/LICENSE), © Lucide
Icons and Contributors): `play`, `pause`, `stop`, `square`, `lock`, `lock-open`,
`share`, `tooltip`, `seek-to`, `loop-2`, `manual-frequency`, `stellar-luminosity`,
`square-arrow-out-up-right`, `zoom`, `zoom-in`, `zoom-out`. Lucide's license applies
to those icons.

Runtime libraries (Radix UI, lucide-react, class-variance-authority, cmdk, vaul,
recharts, and others) are consumed unmodified as npm dependencies and remain under
their own licenses.

## Anatomy (isometric figure kit)

The figure kit under `src/anatomy/` (the isometric geometry in `kit.ts`, `lathe.ts` and `tube.ts`,
the stylesheet `iso.css`, and the line check and Chrome driver in `cli/`) started from
**Anatomy** by Ryan, licensed under the MIT License (© 2026 Ryan; full text in
`src/anatomy/LICENSE-anatomy`, shipped with the package), and was adapted for this design system
(typed, the machine's parts and stage helpers, the page runtime and the React mount). The
original license applies to the derived portions alongside this project's MIT license.
