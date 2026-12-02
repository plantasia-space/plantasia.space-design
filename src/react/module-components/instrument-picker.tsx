import * as React from "react"

import { cn } from "../utils"

const fg = (percent: number) => `color-mix(in oklab, var(--foreground) ${percent}%, transparent)`

/** Where one instrument's load is on this device. */
export type InstrumentLoadView =
  | { state: "loading" | "room"; progress?: number }
  | { state: "failed"; note?: string }

export type InstrumentPickerItem = {
  /** What picking it stores (`builtin:vcsl/marimba`). */
  ref: string
  name: string
  tags: readonly string[]
  zones: number
  /** Velocity layers and round robins at most on any key; shown when more than one. */
  layers?: number
  roundRobins?: number
  /** Decoded size, MB. */
  sizeMb: number
  /** Where it was cut from. */
  source: string
  licence: string
}

export type InstrumentPickerLibrary = {
  id: string
  name: string
  /** One line: who made it, which release. */
  source: string
  licence: string
  instruments: readonly InstrumentPickerItem[]
}

export type InstrumentPickerProps = {
  libraries: readonly InstrumentPickerLibrary[]
  /** The ref in use: marked, and not picked again. */
  current: string
  /** Loads under way or failed, by ref. */
  loads?: Readonly<Record<string, InstrumentLoadView>>
  /** The most an instrument may hold, MB: one over it is dimmed and can't be picked. */
  budgetMb?: number
  /** The libraries themselves are on their way, or couldn't be read. */
  status?: { state: "loading" } | { state: "failed"; note?: string }
  onPick?: (ref: string) => void
  onRetry?: (ref: string) => void
  /** Retry reading the libraries. */
  onReload?: () => void
  onClose?: () => void
  caption?: string
} & Omit<React.HTMLAttributes<HTMLDivElement>, "onChange">

const CLOSE = (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden>
    <path d="M18 6L6 18M6 6l12 12" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
)

const chevron = (open: boolean) => (
  <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="flex-none transition-transform duration-200 ease-out" style={{ transform: `rotate(${open ? 90 : 0}deg)` }}>
    <path d="M3.5 2L6.5 5L3.5 8" fill="none" stroke="currentColor" strokeWidth="1.2" />
  </svg>
)

/**
 * A list of sample libraries and their instruments, to pick the one a module plays: each with its
 * name, tags, zones (and layers or round robins when more than one), size, source and licence. The
 * one in use carries the accent mark; a row shows its own load (a bar), its failure (the reason and
 * Retry), or that it is over the budget (dimmed, can't be picked). Presentation only: the host fetches
 * the libraries and does the load.
 */
export function InstrumentPicker({
  libraries,
  current,
  loads = {},
  budgetMb,
  status,
  onPick,
  onRetry,
  onReload,
  onClose,
  caption = "Instrument",
  className,
  style,
  ...rest
}: InstrumentPickerProps) {
  const [closed, setClosed] = React.useState<Readonly<Record<string, boolean>>>({})
  return (
    <div
      data-slot="instrument-picker"
      role="dialog"
      aria-label={caption}
      className={cn("box-border flex w-full max-w-[420px] flex-col font-sans text-foreground", className)}
      style={{ background: "var(--background)", border: `1px solid ${fg(28)}`, ...style }}
      {...rest}
    >
      <div className="flex min-h-9 items-center gap-2 pr-1 pl-3" style={{ borderBottom: `1px solid ${fg(14)}` }}>
        <span className="flex-1 text-[12px] font-bold">{caption}</span>
        {onClose && (
          <button type="button" aria-label="Close" data-hint="Close the list" onClick={onClose} className="flex size-9 cursor-pointer items-center justify-center border-none bg-transparent" style={{ color: fg(70) }}>
            {CLOSE}
          </button>
        )}
      </div>
      <div className="flex min-h-0 flex-col overflow-y-auto">
        {status?.state === "loading" && <span className="px-3 py-3 text-[11px]" style={{ color: fg(60) }}>Reading the libraries…</span>}
        {status?.state === "failed" && (
          <span className="flex items-center gap-2 px-3 py-3 text-[11px]">
            <span className="min-w-0 flex-1">{status.note ?? "Couldn't read the libraries"}</span>
            {onReload && <RetryButton onClick={onReload} />}
          </span>
        )}
        {libraries.map((library) => {
          const open = !closed[library.id]
          return (
            <div key={library.id} data-slot="instrument-picker-library" className="flex flex-col">
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setClosed((was) => ({ ...was, [library.id]: open }))}
                className="grid cursor-pointer grid-cols-[14px_minmax(0,1fr)_auto] items-center gap-x-1.5 gap-y-px border-none bg-transparent py-2 pr-3 pl-2 text-left text-foreground"
                style={{ borderBottom: `1px solid ${fg(10)}` }}
              >
                {chevron(open)}
                <span className="text-[11.5px] font-bold">{library.name}</span>
                <span className="text-[10px] tabular-nums" style={{ color: fg(60) }}>
                  {library.licence} · {library.instruments.length} instruments
                </span>
                <span />
                <span className="col-[2/-1] text-[10px]" style={{ color: fg(55) }}>{library.source}</span>
              </button>
              {open && library.instruments.map((item) => (
                <Row
                  key={item.ref}
                  item={item}
                  library={library}
                  current={item.ref === current}
                  load={loads[item.ref]}
                  over={budgetMb !== undefined && item.sizeMb > budgetMb}
                  budgetMb={budgetMb}
                  onPick={onPick}
                  onRetry={onRetry}
                />
              ))}
            </div>
          )
        })}
      </div>
      {budgetMb !== undefined && (
        <span className="px-3 pt-2 pb-2.5 text-[10px]" style={{ color: fg(55) }}>Up to {budgetMb} MB per instrument on each head.</span>
      )}
    </div>
  )
}

function RetryButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-hint="Load it again"
      className="ml-auto flex h-[22px] cursor-pointer items-center bg-transparent px-[9px] text-[10px] font-bold text-foreground"
      style={{ border: `1px solid ${fg(45)}` }}
    >
      Retry
    </button>
  )
}

function Row({
  item, library, current, load, over, budgetMb, onPick, onRetry,
}: {
  item: InstrumentPickerItem
  library: InstrumentPickerLibrary
  current: boolean
  load?: InstrumentLoadView
  over: boolean
  budgetMb?: number
  onPick?: (ref: string) => void
  onRetry?: (ref: string) => void
}) {
  const busy = load?.state === "loading" || load?.state === "room"
  const failed = load?.state === "failed"
  const percent = busy && load.progress != null ? Math.round(Math.max(0, Math.min(1, load.progress)) * 100) : null
  const status = over
    ? `Over the ${budgetMb} MB per head limit: can't be picked`
    : busy ? `${load.state === "room" ? "Loading on this device" : "Loading"}${percent != null ? ` ${percent} %` : "…"}`
      : failed ? load.note ?? "Couldn't load" : ""
  const counts = [
    `${item.zones} ${item.zones === 1 ? "zone" : "zones"}`,
    ...(item.layers && item.layers > 1 ? [`${item.layers} layers`] : []),
    ...(item.roundRobins && item.roundRobins > 1 ? [`up to ${item.roundRobins} round robins`] : []),
  ].join(" · ")
  return (
    <div data-slot="instrument-picker-item" data-current={current || undefined} className="flex flex-col" style={{ borderBottom: `1px solid ${fg(8)}`, background: current ? fg(7) : "transparent" }}>
      <button
        type="button"
        data-hint={over ? status : current ? `${item.name} · in use` : `Play ${item.name}: it loads, then swaps in; every value stays`}
        aria-disabled={over || undefined}
        aria-current={current || undefined}
        onClick={() => { if (!over && !current) onPick?.(item.ref) }}
        className={cn(
          "grid grid-cols-[6px_minmax(0,1fr)_auto] items-start gap-x-3 border-none bg-transparent px-3 py-[9px] text-left text-foreground",
          over ? "cursor-not-allowed opacity-40" : current ? "cursor-default" : "cursor-pointer",
        )}
      >
        <span className="mt-[5px] size-1.5" style={{ background: current ? "var(--highlight)" : "transparent" }} />
        <span className="flex min-w-0 flex-col gap-[3px]">
          <span className="text-[12px] font-bold">{item.name}</span>
          <span className="flex flex-wrap items-center gap-1">
            {item.tags.map((tag) => (
              <span key={tag} className="flex h-[15px] items-center px-1 text-[9.5px]" style={{ border: `1px solid ${fg(22)}`, color: fg(72) }}>{tag}</span>
            ))}
            <span className="text-[10px] tabular-nums" style={{ color: fg(62) }}>{counts}</span>
          </span>
          <span className="text-[10px] leading-[1.4]" style={{ color: fg(55) }}>
            From {library.name}: {item.source} · {item.licence}
          </span>
        </span>
        <span className="pt-px text-[10.5px] whitespace-nowrap tabular-nums" style={{ color: over ? "var(--foreground)" : fg(65), fontWeight: over ? 700 : undefined }}>
          {item.sizeMb.toFixed(1)} MB
        </span>
      </button>
      {status && (
        <span className="flex items-center gap-2 pr-3 pb-[9px] pl-[26px]">
          {percent != null && (
            <span className="relative flex h-[3px] max-w-[140px] flex-1" style={{ background: fg(16) }}>
              <span className="absolute inset-y-0 left-0" style={{ width: `${percent}%`, background: "var(--highlight)" }} />
            </span>
          )}
          <span className="text-[10px] tabular-nums" style={{ color: failed ? "var(--foreground)" : fg(60) }}>{status}</span>
          {failed && onRetry && <RetryButton onClick={() => onRetry(item.ref)} />}
        </span>
      )}
    </div>
  )
}
