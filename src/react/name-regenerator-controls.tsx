'use client'

import * as React from 'react'
import { RefreshCw, Square } from 'lucide-react'
import { Button } from './button'
import { KingdomSelector, type KingdomOption } from './kingdom-selector'
import { Label } from './label'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { cn } from './utils'

export interface NameRegeneratorLabels {
  regenerate: string
  stop: string
  /** Accessible name of the source picker. */
  source: string
}

const DEFAULT_LABELS: NameRegeneratorLabels = {
  regenerate: 'Regenerate name',
  stop: 'Stop',
  source: 'Source',
}

export interface NameRegeneratorControlsProps {
  /** Optional field label on the left of the row. */
  label?: React.ReactNode
  /** Optional line under the row. */
  helper?: React.ReactNode
  /** The sources a name can be drawn from (kingdoms, and whatever the catalogue grows into). */
  options: KingdomOption[]
  selectedValue: string
  onSelect: (value: string) => void
  isRegenerating: boolean
  onRegenerate: () => void
  onStop: () => void
  /**
   * How the source picker is drawn. Defaults to the dropdown, because the list grows with the
   * catalogue and a strip of glyphs stops being scannable past a handful; `icons` keeps the compact
   * strip for a genuinely tight surface.
   */
  variant?: 'dropdown' | 'icons'
  disabled?: boolean
  /** Portal target for the picker's menu and the tooltip. */
  container?: HTMLElement | null
  labels?: Partial<NameRegeneratorLabels>
  className?: string
}

/**
 * Pick which source a generated name is drawn from, and run or stop the generation. The picker is
 * the same `KingdomSelector` the image cropper shows beside its Regenerate, so choosing a source
 * looks and behaves the same wherever it appears. Fetching the name is the app's `onRegenerate`.
 */
export function NameRegeneratorControls({
  label,
  helper,
  options,
  selectedValue,
  onSelect,
  isRegenerating,
  onRegenerate,
  onStop,
  variant = 'dropdown',
  disabled = false,
  container,
  labels: labelsProp,
  className,
}: NameRegeneratorControlsProps) {
  const t = { ...DEFAULT_LABELS, ...labelsProp }
  const action = isRegenerating ? t.stop : t.regenerate
  return (
    <TooltipProvider>
      <div data-slot="name-regenerator-controls" className={cn('space-y-3', className)}>
        <div className="flex flex-wrap items-center gap-3">
          {label ? <Label>{label}</Label> : null}
          <div className="ml-auto flex items-center gap-2">
            <KingdomSelector
              options={options}
              value={selectedValue}
              onValueChange={onSelect}
              variant={variant}
              size="sm"
              disabled={disabled || isRegenerating}
              aria-label={t.source}
              container={container}
              className={variant === 'dropdown' ? 'w-[160px]' : undefined}
            />
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={disabled}
                  onClick={isRegenerating ? onStop : onRegenerate}
                  aria-label={action}
                >
                  {isRegenerating ? (
                    <Square className="h-4 w-4 animate-spin text-destructive" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent container={container}>{action}</TooltipContent>
            </Tooltip>
          </div>
        </div>
        {helper ? <p className="text-xs text-muted-foreground">{helper}</p> : null}
      </div>
    </TooltipProvider>
  )
}
