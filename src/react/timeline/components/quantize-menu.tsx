"use client"

import * as React from "react"

import { cn } from "../../utils"
import { Button } from "../../button"
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "../../dropdown-menu"
import { QUANTIZE_PRESETS, type QuantizeGridId, type QuantizePreset } from "../quantize"

export interface QuantizeMenuProps {
  /** Current grid id (controlled). */
  value: QuantizeGridId
  /** Fired with the chosen grid id. */
  onValueChange: (id: QuantizeGridId) => void
  /** Grid options to list. Defaults to {@link QUANTIZE_PRESETS} (launch grid); snap surfaces pass
   *  `SNAP_PRESETS` to add the adaptive "Auto" option. */
  presets?: QuantizePreset[]
  /** Leading icon — e.g. a magnet for snap, so the control reads as "snap" at a glance. */
  icon?: React.ReactNode
  /** Menu heading (default "Grid"). */
  heading?: React.ReactNode
  /** Label to show for the `none` preset (default "None"; snap uses "Off"). */
  noneLabel?: string
  /** Hide the trailing current-value text for an icon-only trigger. Default false. */
  hideValue?: boolean
  /** Trigger button variant (default "outline"; e.g. "ghost" for a lighter chrome control). */
  variant?: React.ComponentProps<typeof Button>["variant"]
  className?: string
  "aria-label"?: string
  disabled?: boolean
  /** Optional Radix Portal container for the dropdown menu. Defaults to `document.body`. Pass a
   *  themed element so the portalled menu inherits that scope's tokens instead of the host
   *  document's theme. */
  container?: HTMLElement | null
  /** Trigger id — forwarded to the button (e.g. a consumer's MIDI-learn target). */
  id?: string
  /** Extra `data-*` attributes forwarded to the trigger button (e.g. `data-automatable`). */
  [dataAttr: `data-${string}`]: unknown
  /**
   * Custom trigger element, replacing the built-in ghost `Button`, for a host that wants its own
   * chrome (e.g. a `CornerButton` icon+value stack instead of the default inline `[icon] value`
   * pill) while keeping this component's popover/selection logic as the single source of truth for
   * "pick a quantize grid." Receives the already-resolved current-value label so the caller never
   * has to duplicate the `none`/preset-lookup rule. Must render exactly one focusable element (it's
   * passed to `DropdownMenuTrigger asChild`, so it takes the trigger's click/keyboard handling).
   * When provided, `icon`/`hideValue`/`variant`/`className`/`aria-label`/`disabled`/`id`/`data-*` are
   * ignored — the custom element owns its own chrome and forwarded props instead.
   */
  trigger?: (ctx: { current: string }) => React.ReactElement
}

/**
 * QuantizeMenu — a tap-and-desktop-friendly grid picker: a small button showing
 * `[icon] currentValue` that opens a {@link DropdownMenu} of the quantize presets
 * (None · 8…1 Bars · 1/2…1/32). Unlike a right-click context menu it works on touch
 * (tap to open) AND monitors the current selection inline, so it doubles as the status
 * readout. The ICON + STATUS variant (use it for snap / touch surfaces); for a plain
 * compact combobox use {@link QuantizeSelect}. Built on the design-lib Button +
 * DropdownMenu. Pure GUI — picks a {@link QuantizeGridId}; the app resolves + applies it
 * (edit snap, launch grid, …). Pass `trigger` for a host-owned trigger element (see prop doc).
 */
export function QuantizeMenu({ value, onValueChange, presets = QUANTIZE_PRESETS, icon, heading = "Grid", noneLabel = "None", hideValue = false, variant = "outline", className, disabled, "aria-label": ariaLabel, trigger, container, ...rest }: QuantizeMenuProps) {
  const current = value === "none" ? noneLabel : presets.find((p) => p.id === value)?.label ?? value
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        {trigger ? (
          trigger({ current })
        ) : (
          <Button
            type="button"
            variant={variant}
            size="sm"
            disabled={disabled}
            data-slot="quantize-menu"
            aria-label={ariaLabel ?? "Grid"}
            className={cn("h-7 gap-1.5 px-2", className)}
            {...rest}
          >
            {icon}
            {!hideValue && <span className="font-mono text-xs">{current}</span>}
          </Button>
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent container={container} align="end" className="min-w-[7rem]">
        <DropdownMenuLabel>{heading}</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={value} onValueChange={(v) => onValueChange(v as QuantizeGridId)}>
          {presets.map((p) => (
            <DropdownMenuRadioItem key={p.id} value={p.id} className="text-xs">
              {p.id === "none" ? noneLabel : p.label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
