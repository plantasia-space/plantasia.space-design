'use client';

import * as React from 'react';
import { Toaster as Sonner, toast as sonnerToast, type ToasterProps } from 'sonner';

// Framework-agnostic toaster: the theme arrives as a prop instead of the
// next-themes hook root used — pass your theme provider's resolved value
// (root wraps this with useTheme(); plain apps can pass 'dark'/'light').
const Toaster = ({ theme = 'system', ...props }: ToasterProps) => {
  return (
    <Sonner
      theme={theme}
      className="toaster group"
      position="bottom-center"
      style={
        {
          '--normal-bg': 'var(--background)',
          '--normal-text': 'var(--popover-foreground)',
          '--normal-border': 'var(--border)',
          '--success-bg': 'var(--background)',
          '--info-bg': 'var(--background)',
          '--warning-bg': 'var(--background)',
          '--error-bg': 'var(--background)',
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
