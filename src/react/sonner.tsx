'use client';

import * as React from 'react';
import { Toaster as Sonner, toast as sonnerToast, type ToasterProps } from 'sonner';

/**
 * Framework-agnostic toaster: the theme arrives as a prop instead of the next-themes hook root used
 * — pass your theme provider's resolved value (root wraps this with useTheme(); plain apps can pass
 * 'dark'/'light').
 *
 * Two things to know before reaching for `richColors`:
 *
 * - **It is a Toaster-level switch here, not a per-toast one.** Left off, this component pins every
 *   variant background to the page ground with an inline style, and an inline style outranks the
 *   rules rich colours are carried by — so `toast.error(…, { richColors: true })` under a plain
 *   `<Toaster />` still renders neutral. Turn it on here and the per-toast flag works as sonner
 *   documents it.
 * - **Pass an explicit `theme` with it.** Rich colours come from sonner's own palette, keyed on the
 *   resolved theme, and the default 'system' follows the operating system rather than your app. An
 *   app whose theme is a user preset can otherwise land a pale-green toast in a dark UI on a
 *   light-preferring machine. Without `richColors` the pins hide that mismatch entirely.
 */
const Toaster = ({ theme = 'system', richColors, ...props }: ToasterProps) => {
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      position="bottom-center"
      richColors={richColors}
      style={
        {
          '--normal-bg': 'var(--background)',
          '--normal-text': 'var(--popover-foreground)',
          // No outline on a toast: it is a transient message over the app, not a framed surface.
          // Every variant, so a success/error toast doesn't reintroduce the border sonner defaults to.
          '--normal-border': 'transparent',
          '--success-border': 'transparent',
          '--info-border': 'transparent',
          '--warning-border': 'transparent',
          '--error-border': 'transparent',
          // Flattening every variant to the page ground is what makes a toast one calm surface — but
          // an inline style outranks the rules `richColors` switches on, so asking for rich colours
          // and getting the neutral toast anyway was the only possible outcome. Opting in now drops
          // these four and lets sonner's own variant backgrounds through; leaving them out is
          // byte-identical for everyone who does not.
          ...(richColors
            ? {}
            : {
                '--success-bg': 'var(--background)',
                '--info-bg': 'var(--background)',
                '--warning-bg': 'var(--background)',
                '--error-bg': 'var(--background)',
              }),
        } as React.CSSProperties
      }
      {...props}
    />
  );
};

// The imperative `toast()` — the SAME bundled sonner instance the <Toaster> renders, so consumers
// (orbiters etc.) drive toasts without adding their own `sonner` dep (a second copy writes a different
// module store → toasts silently never appear).
//
// Typed against a LOCAL `ToastFn` (not `typeof sonnerToast`) so the emitted .d.ts is self-contained —
// it carries no `import('sonner')` reference, which a consumer without a direct sonner dep (or behind a
// symlinked local-link) can't resolve. Covers the common imperative surface; cast bridges the instance.
type ToastInput = React.ReactNode;
interface ToastOptions {
  duration?: number;
  description?: React.ReactNode;
  id?: string | number;
  [key: string]: unknown;
}
type ToastReturn = string | number;
type ToastMethod = (message: ToastInput, opts?: ToastOptions) => ToastReturn;
type ToastFn = ToastMethod & {
  success: ToastMethod;
  error: ToastMethod;
  warning: ToastMethod;
  info: ToastMethod;
  message: ToastMethod;
  loading: ToastMethod;
  dismiss: (id?: string | number) => ToastReturn;
};

const toast = sonnerToast as unknown as ToastFn;

export { Toaster, toast };
export type { ToastFn, ToastOptions };
