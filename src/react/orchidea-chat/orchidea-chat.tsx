/**
 * OrchideaChat — the pieces of a conversation with Orchidea, which acts for the person: a head that
 * carries Orchidea's figure, name and mood; a feed of messages; the steps of a request as they
 * happen; a card that asks for the person's OK; a first-use notice; a compose box whose tools slot
 * takes the platform's `ModelPicker`. Presentation only: what Orchidea is, how it is reached and what it costs are the
 * consumer's. The same pieces make a side panel (`layout="panel"`, full height, beside the page) or
 * a floating window (`layout="window"`, a fixed-size card, usually inside a `FloatingDock`).
 */
import * as React from 'react'
import { ArrowUp, Check, ChevronDown, Circle, Copy, Square, ThumbsDown, ThumbsUp, Undo2, X } from 'lucide-react'

import type { CapabilityKind, LoaderEntity, StepOrbKind } from '../../loaders'
import { stepOrbForCapability } from '../../loaders'
import { Button } from '../button'
import { Checkbox } from '../checkbox'
import { Input } from '../input'
import { BudOrb, StepOrb } from '../orchidea-orbs'
import { PlantLoader } from '../plant-loader'
import { Textarea } from '../textarea'
import { ToggleGroup, ToggleGroupItem } from '../toggle-group'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '../tooltip'
import { cn } from '../utils'

// ---- root -------------------------------------------------------------------------------------

export interface OrchideaChatProps extends React.ComponentProps<'section'> {
  /** `panel`: fills its box (a side panel). `window`: a fixed-size card that floats over the page. */
  layout?: 'panel' | 'window'
}

function OrchideaChat({ layout = 'panel', className, ...props }: OrchideaChatProps) {
  return <section data-slot="orchidea-chat" data-layout={layout} className={cn('ps-orchidea-chat', className)} {...props} />
}

// ---- head -------------------------------------------------------------------------------------

export interface OrchideaChatHeaderProps extends Omit<React.ComponentProps<'header'>, 'title'> {
  /** The conversation's name (an `OrchideaChatTitle`), centred between the corners (under the figure when there is one). */
  title?: React.ReactNode
  /** Orchidea's picture (a character, an icon). Shown centred above the name. */
  figure?: React.ReactNode
  name: React.ReactNode
  /** Show the name under the figure. Off when the figure and the page already say who it is; it is still read out. */
  showName?: boolean
  /** One or two words for what it is doing now ("thinking", "needs your OK"), read out to screen readers only. */
  status?: React.ReactNode
  /** Actions on the left corner (the menu). */
  leading?: React.ReactNode
  /** Actions on the right corner (minimise, close). */
  trailing?: React.ReactNode
}

function OrchideaChatHeader({ title, figure, name, showName = true, status, leading, trailing, className, ...props }: OrchideaChatHeaderProps) {
  return (
    <header data-slot="orchidea-chat-header" className={cn('ps-orchidea-chat__head', className)} {...props}>
      {leading ? <div className="ps-orchidea-chat__corner" data-side="leading">{leading}</div> : null}
      {trailing ? <div className="ps-orchidea-chat__corner" data-side="trailing">{trailing}</div> : null}
      {figure ? <div className="ps-orchidea-chat__figure">{figure}</div> : null}
      {title ? <div className="ps-orchidea-chat__head-title">{title}</div> : null}
      <div className={showName ? 'ps-orchidea-chat__name' : 'ps-orchidea-chat__status'}>{name}</div>
      {/* The figure shows what it is doing; the words are for screen readers. */}
      {/* Always there, so a change of words is announced (a live region born with its text is not). */}
      <span className="ps-orchidea-chat__status" aria-live="polite">
        {status}
      </span>
    </header>
  )
}

// ---- feed -------------------------------------------------------------------------------------

export type OrchideaChatFeedProps = React.ComponentProps<'div'>

/**
 * The scrolling list of messages. It follows the newest line while the person is at the bottom,
 * and stays put once they scroll up to read.
 */
function OrchideaChatFeed({ className, children, ...props }: OrchideaChatFeedProps) {
  const ref = React.useRef<HTMLDivElement>(null)
  const pinned = React.useRef(true)
  React.useEffect(() => {
    const el = ref.current
    if (!el) return
    const onScroll = () => {
      pinned.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
    }
    const follow = () => {
      if (pinned.current) el.scrollTop = el.scrollHeight
    }
    follow()
    el.addEventListener('scroll', onScroll, { passive: true })
    const observer = new MutationObserver(follow)
    observer.observe(el, { childList: true, subtree: true, characterData: true })
    return () => {
      el.removeEventListener('scroll', onScroll)
      observer.disconnect()
    }
  }, [])
  return (
    <div ref={ref} data-slot="orchidea-chat-feed" role="log" className={cn('ps-orchidea-chat__feed', className)} {...props}>
      {children}
    </div>
  )
}

// ---- message ----------------------------------------------------------------------------------

export interface OrchideaChatMessageProps extends React.ComponentProps<'div'> {
  /** `person` sits right, `orchidea` left. */
  from: 'person' | 'orchidea'
  /** A line that failed (a refusal, an error): drawn quieter, with a destructive edge. */
  tone?: 'default' | 'error'
}

function OrchideaChatMessage({ from, tone = 'default', className, ...props }: OrchideaChatMessageProps) {
  return (
    <div
      data-slot="orchidea-chat-message"
      data-from={from}
      data-tone={tone === 'default' ? undefined : tone}
      className={cn('ps-orchidea-chat__message', className)}
      {...props}
    />
  )
}

// ---- steps ------------------------------------------------------------------------------------

export type OrchideaChatStepState = 'running' | 'done' | 'failed' | 'skipped'

export interface OrchideaChatStep {
  id: string
  label: React.ReactNode
  /** A quieter word after the label (a value, a target). */
  detail?: React.ReactNode
  state: OrchideaChatStepState
  /** What the step does, from its capability: while it runs, a step that reads shows Scan, one that
   *  changes something Shape, one that makes something new Compose. Without one, Shape. */
  kind?: CapabilityKind
}

export interface OrchideaChatStepsProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** The summary row ("Working · 3", "4 changes"). Click it to fold or unfold the list. */
  title: React.ReactNode
  steps: OrchideaChatStep[]
  /** Uncontrolled starting state; folded lists still show the title. */
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  /** The place Orchidea works on: a running step's orb takes its colour. */
  place?: LoaderEntity
}

function StepMark({ state, kind, place }: { state: OrchideaChatStepState; kind?: CapabilityKind; place?: LoaderEntity }) {
  if (state === 'running') return <StepOrb kind={stepOrbForCapability(kind ?? 'mutation')} entity={place} />
  if (state === 'done') return <Check aria-hidden />
  if (state === 'failed') return <X aria-hidden />
  return <Circle aria-hidden />
}

function OrchideaChatSteps({
  title,
  steps,
  defaultOpen = true,
  open: openProp,
  onOpenChange,
  place,
  className,
  ...props
}: OrchideaChatStepsProps) {
  const [own, setOwn] = React.useState(defaultOpen)
  const open = openProp ?? own
  const listId = React.useId()
  const toggle = () => {
    if (openProp === undefined) setOwn(!open)
    onOpenChange?.(!open)
  }
  return (
    <div data-slot="orchidea-chat-steps" data-open={open ? '' : undefined} className={cn('ps-orchidea-chat__steps', className)} {...props}>
      <button type="button" className="ps-orchidea-chat__steps-title" aria-expanded={open} aria-controls={listId} onClick={toggle}>
        <span>{title}</span>
        <ChevronDown aria-hidden className="ps-orchidea-chat__chevron" />
      </button>
      {open ? (
        <ol id={listId} className="ps-orchidea-chat__step-list">
          {steps.map((step) => (
            <li key={step.id} data-state={step.state} className="ps-orchidea-chat__step">
              <StepMark state={step.state} kind={step.kind} place={place} />
              <span>
                <span className="ps-orchidea-chat__step-label">{step.label}</span>
                {step.detail ? <span className="ps-orchidea-chat__step-detail"> {step.detail}</span> : null}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </div>
  )
}

// ---- wait -------------------------------------------------------------------------------------

export interface OrchideaChatWaitProps extends React.ComponentProps<'div'> {
  /** The orb: `bud` (default) while Orchidea thinks, or a step orb (`constellation` while the
   *  conversations load). */
  orb?: 'bud' | StepOrbKind
  /** Bud fully open: how a finished request ends, in the place's colour, instead of a check. */
  open?: boolean
  /** The place Orchidea works on, for the orb's colour. */
  place?: LoaderEntity
}

/**
 * A row that waits: the orb and a word ("Thinking", "Loading conversations"). Shown while a request
 * runs and no step is running (after it starts, between steps). With `open`, the bud stays open:
 * the request is done.
 */
function OrchideaChatWait({ orb = 'bud', open, place, className, children, ...props }: OrchideaChatWaitProps) {
  return (
    <div
      data-slot="orchidea-chat-wait"
      data-open={open || undefined}
      role="status"
      className={cn('ps-orchidea-chat__wait', className)}
      {...props}
    >
      {orb === 'bud' ? <BudOrb open={open} entity={place} /> : <StepOrb kind={orb} entity={place} />}
      <span>{children}</span>
    </div>
  )
}

// ---- confirm ----------------------------------------------------------------------------------

export interface OrchideaChatConfirmProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** The small line above ("Needs your OK"). */
  kicker?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  confirmLabel: string
  cancelLabel: string
  onConfirm: () => void
  onCancel: () => void
  /** Removing or replacing something: the confirm button reads destructive. */
  destructive?: boolean
  /** More to answer before confirming (a rating, a note), between the words and the buttons. */
  children?: React.ReactNode
  /** The place Orchidea works on: the kicker's Breath orb (waiting for the OK) takes its colour. */
  place?: LoaderEntity
  /** The kicker's Breath orb: on for a question Orchidea waits on (the default); off for a card the person opened. */
  orb?: boolean
}

function OrchideaChatConfirm({
  kicker,
  place,
  orb = true,
  title,
  description,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  destructive,
  className,
  children,
  ...props
}: OrchideaChatConfirmProps) {
  // Answered once: a double click must not say yes twice. A new question is a new card (key it).
  const [answered, setAnswered] = React.useState(false)
  const answer = (fn: () => void) => () => {
    if (answered) return
    setAnswered(true)
    fn()
  }
  return (
    <div data-slot="orchidea-chat-confirm" role="group" className={cn('ps-orchidea-chat__confirm', className)} {...props}>
      {kicker ? (
        <div className="ps-orchidea-chat__kicker">
          {orb ? <StepOrb kind="breath" entity={place} /> : null}
          {kicker}
        </div>
      ) : null}
      <div className="ps-orchidea-chat__confirm-title">{title}</div>
      {description ? <div className="ps-orchidea-chat__confirm-text">{description}</div> : null}
      {children ? <div className="ps-orchidea-chat__confirm-more">{children}</div> : null}
      <div className="ps-orchidea-chat__actions">
        <Button size="sm" variant={destructive ? 'destructiveFilled' : 'default'} disabled={answered} onClick={answer(onConfirm)}>
          {confirmLabel}
        </Button>
        <Button size="sm" variant="outline" disabled={answered} onClick={answer(onCancel)}>
          {cancelLabel}
        </Button>
      </div>
    </div>
  )
}

// ---- actions under a request ------------------------------------------------------------------

/** The marks an answer's actions can wear; a site may pass its own node instead. */
export type OrchideaChatActionIcon = 'thumbs-up' | 'thumbs-down' | 'copy' | 'check' | 'undo'

const ACTION_ICONS: Record<OrchideaChatActionIcon, React.ComponentType<{ className?: string }>> = {
  'thumbs-up': ThumbsUp,
  'thumbs-down': ThumbsDown,
  copy: Copy,
  check: Check,
  undo: Undo2,
}

/** One action on an answer: an icon button, named by its tooltip and for screen readers. */
export interface OrchideaChatAction {
  id: string
  /** Its name: the tooltip and the accessible name (there are no words beside the icon). */
  label: string
  icon: OrchideaChatActionIcon | React.ReactNode
  onSelect: () => void
  /** A toggle that is on (a 👍 given). */
  pressed?: boolean
  disabled?: boolean
}

export interface OrchideaChatActionsProps extends React.ComponentProps<'div'> {
  /** A quiet note at the right end (what the request cost). */
  meta?: React.ReactNode
  /** A smaller second line under the note (how the cost came about). */
  metaDetail?: React.ReactNode
  /** Icon actions at the start of the row (rate, copy); more can join the list. */
  actions?: OrchideaChatAction[]
  /** The actions' group name for screen readers ("Answer actions"). */
  actionsLabel?: string
}

/** The row under a finished request: its actions (rate, copy, undo) on the left, a quiet note on the right. */
function OrchideaChatActions({ meta, metaDetail, actions, actionsLabel, className, children, ...props }: OrchideaChatActionsProps) {
  return (
    <div data-slot="orchidea-chat-actions" className={cn('ps-orchidea-chat__row', className)} {...props}>
      {actions?.length ? (
        <TooltipProvider>
          <div role="toolbar" aria-label={actionsLabel} className="ps-orchidea-chat__icon-actions">
            {actions.map((action) => {
              const Mark = typeof action.icon === 'string' && action.icon in ACTION_ICONS ? ACTION_ICONS[action.icon as OrchideaChatActionIcon] : null
              return (
                <Tooltip key={action.id}>
                  <TooltipTrigger asChild>
                    <Button
                      type="button"
                      variant="ghostToggle"
                      size="icon"
                      data-action={action.id}
                      aria-label={action.label}
                      aria-pressed={action.pressed === undefined ? undefined : action.pressed}
                      disabled={action.disabled}
                      onClick={action.onSelect}
                      className="ps-orchidea-chat__icon-action size-7"
                    >
                      {Mark ? <Mark className="size-3.5" /> : (action.icon as React.ReactNode)}
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>{action.label}</TooltipContent>
                </Tooltip>
              )
            })}
          </div>
        </TooltipProvider>
      ) : null}
      {children}
      {meta || metaDetail ? (
        <span className="ps-orchidea-chat__row-meta ps-orchidea-chat__meta-stack">
          {meta ? <span className="ps-orchidea-chat__meta">{meta}</span> : null}
          {/* Hidden by the stack's own style; where that style is missing it keeps the two apart. */}
          {meta && metaDetail ? <span className="ps-orchidea-chat__meta-sep" aria-hidden> · </span> : null}
          {metaDetail ? <span className="ps-orchidea-chat__meta ps-orchidea-chat__meta-detail">{metaDetail}</span> : null}
        </span>
      ) : null}
    </div>
  )
}

// ---- suggestions ------------------------------------------------------------------------------

/** One way to go on: a short label on the button, and the full request it stands for. */
export interface OrchideaChatSuggestion {
  label: string
  /** What picking it asks (a whole sentence: what to do and how). The label when absent. */
  prompt?: string
}

export interface OrchideaChatSuggestionsProps extends Omit<React.ComponentProps<'div'>, 'onSelect'> {
  /** Short ways to start or go on ("Add a reverb"); each is one button. */
  suggestions: OrchideaChatSuggestion[]
  /** A suggestion was picked: the site puts its prompt in the text box for the person to send. */
  onSelect: (suggestion: OrchideaChatSuggestion) => void
  /** The group's name for screen readers ("Ways to start"). */
  label?: string
  disabled?: boolean
  /** The most that ever show at once (the first ones given). Three by default. */
  max?: number
}

/** A few short ways to start or go on, as quiet links (under the welcome, under the last answer). */
function OrchideaChatSuggestions({ suggestions, onSelect, label, disabled, max = 3, className, ...props }: OrchideaChatSuggestionsProps) {
  // The same label twice shows once (a model may repeat itself).
  const shown = suggestions.filter((s, i) => suggestions.findIndex((o) => o.label === s.label) === i).slice(0, max)
  if (!shown.length) return null
  return (
    <div data-slot="orchidea-chat-suggestions" role="group" aria-label={label} className={cn('ps-orchidea-chat__suggestions', className)} {...props}>
      {shown.map((s, i) => (
        <Button key={i} type="button" size="sm" variant="link" disabled={disabled} title={s.prompt} className="ps-orchidea-chat__suggestion" onClick={() => onSelect(s)}>
          {s.label}
        </Button>
      ))}
    </div>
  )
}

// ---- loading ----------------------------------------------------------------------------------

export interface OrchideaChatLoadingProps extends Omit<React.ComponentProps<'div'>, 'children'> {
  /** What it is doing now, typed in Terminal style ("Loading assistant", "Opening conversation"). */
  label: string
  /** The place it works on, for the loader's colour. */
  place?: LoaderEntity
}

/** The panel's one loading state: Orchidea's loader in the middle of the body, saying what it is doing. */
function OrchideaChatLoading({ label, place, className, style, ...props }: OrchideaChatLoadingProps) {
  return (
    <div
      data-slot="orchidea-chat-loading"
      className={cn('ps-orchidea-chat__loading', className)}
      // Centred in the whole body even where the chat's stylesheet has not reached (a host's own CSS).
      // The minimum height keeps it a centred block when the container gives the panel no height.
      style={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 240, width: '100%', ...style }}
      {...props}
    >
      <PlantLoader kind="orchidea" size={48} entity={place} label={label} />
    </div>
  )
}

// ---- notice -----------------------------------------------------------------------------------

export interface OrchideaChatNoticeProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode
  /** What the person should know before the first request (where it goes, a policy link). */
  children: React.ReactNode
  /** A box the person has to tick first ("I'm 18 or older"). Omit for a notice with no box. */
  checkLabel?: React.ReactNode
  /**
   * A choice offered with the notice, unticked, that never holds back accepting (a separate
   * consent). Its value arrives with `onAccept`.
   */
  optionLabel?: React.ReactNode
  acceptLabel: string
  onAccept: (choices: { option: boolean }) => void
  busy?: boolean
}

function OrchideaChatNotice({ title, children, checkLabel, optionLabel, acceptLabel, onAccept, busy, className, ...props }: OrchideaChatNoticeProps) {
  const [checked, setChecked] = React.useState(false)
  const [option, setOption] = React.useState(false)
  const boxId = React.useId()
  const optionId = React.useId()
  return (
    <div data-slot="orchidea-chat-notice" className={cn('ps-orchidea-chat__notice', className)} {...props}>
      <div className="ps-orchidea-chat__notice-title">{title}</div>
      <div className="ps-orchidea-chat__notice-text">{children}</div>
      {checkLabel ? (
        <label htmlFor={boxId} className="ps-orchidea-chat__check">
          <Checkbox id={boxId} checked={checked} onCheckedChange={(v) => setChecked(v === true)} />
          <span>{checkLabel}</span>
        </label>
      ) : null}
      {optionLabel ? (
        <label htmlFor={optionId} className="ps-orchidea-chat__check ps-orchidea-chat__check--option">
          <Checkbox id={optionId} checked={option} onCheckedChange={(v) => setOption(v === true)} />
          <span>{optionLabel}</span>
        </label>
      ) : null}
      <div>
        <Button size="sm" disabled={busy || (Boolean(checkLabel) && !checked)} onClick={() => onAccept({ option })}>
          {acceptLabel}
        </Button>
      </div>
    </div>
  )
}

// ---- rating -----------------------------------------------------------------------------------

export interface OrchideaChatRatingProps extends Omit<React.ComponentProps<'div'>, 'onChange' | 'dir' | 'defaultValue'> {
  value: 'up' | 'down' | null
  /** Pressing the chosen one again clears it. */
  onValueChange: (value: 'up' | 'down' | null) => void
  /** The group's name for screen readers ("Rate this conversation"). */
  label: string
  upLabel: string
  downLabel: string
  disabled?: boolean
}

/** Good or not good, optional: the lib's single-choice ToggleGroup with two thumbs. */
function OrchideaChatRating({ value, onValueChange, label, upLabel, downLabel, disabled, className, ...props }: OrchideaChatRatingProps) {
  return (
    <ToggleGroup
      data-slot="orchidea-chat-rating"
      type="single"
      aria-label={label}
      value={value ?? ''}
      onValueChange={(next: string) => onValueChange(next === 'up' || next === 'down' ? next : null)}
      disabled={disabled}
      className={cn('ps-orchidea-chat__rating', className)}
      {...props}
    >
      <ToggleGroupItem value="up" aria-label={upLabel} title={upLabel}>
        <ThumbsUp className="size-4" />
      </ToggleGroupItem>
      <ToggleGroupItem value="down" aria-label={downLabel} title={downLabel}>
        <ThumbsDown className="size-4" />
      </ToggleGroupItem>
    </ToggleGroup>
  )
}

// ---- composer ---------------------------------------------------------------------------------

export interface OrchideaChatComposerProps extends Omit<React.ComponentProps<'form'>, 'onSubmit' | 'onChange'> {
  value: string
  onValueChange: (value: string) => void
  /** Enter sends (Shift+Enter is a new line). */
  onSubmit: (value: string) => void
  /** While a request runs the send button becomes a stop button. */
  running?: boolean
  onStop?: () => void
  /** Nothing can be sent (no credits, not allowed); the box still shows why through `meta`. */
  disabled?: boolean
  placeholder?: string
  /** The text box's accessible name ("Message"). */
  inputLabel: string
  sendLabel: string
  stopLabel: string
  /** Left of the send button: the platform's `ModelPicker`. */
  tools?: React.ReactNode
  /** A quiet line beside the tools (why sending is off). */
  meta?: React.ReactNode
  /** A short, quiet line under the box (e.g. that answers can be wrong); read with the text box. */
  note?: React.ReactNode
  maxLength?: number
  /** Gets the text box, to focus it from outside. */
  inputRef?: React.Ref<HTMLTextAreaElement>
}

function OrchideaChatComposer({
  value,
  onValueChange,
  onSubmit,
  running,
  onStop,
  disabled,
  placeholder,
  inputLabel,
  sendLabel,
  stopLabel,
  tools,
  meta,
  note,
  maxLength,
  inputRef,
  className,
  ...props
}: OrchideaChatComposerProps) {
  const noteId = React.useId()
  const canSend = !running && !disabled && value.trim().length > 0
  const send = () => {
    if (canSend) onSubmit(value.trim())
  }
  return (
    <form
      data-slot="orchidea-chat-composer"
      className={cn('ps-orchidea-chat__composer', className)}
      onSubmit={(e) => {
        e.preventDefault()
        send()
      }}
      {...props}
    >
      <Textarea
        ref={inputRef}
        rows={2}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={inputLabel}
        aria-describedby={note ? noteId : undefined}
        className="ps-orchidea-chat__input min-h-0"
        onChange={(e) => onValueChange(e.target.value)}
        onKeyDown={(e) => {
          // Safari ends a composition before the Enter that confirms it (keyCode 229): not a send.
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
            e.preventDefault()
            send()
          }
        }}
      />
      <div className="ps-orchidea-chat__tools">
        {tools}
        {meta ? <span className="ps-orchidea-chat__meta">{meta}</span> : null}
        {running ? (
          <Button type="button" size="icon" variant="outline" aria-label={stopLabel} title={stopLabel} onClick={onStop} className="ps-orchidea-chat__send">
            <Square aria-hidden />
          </Button>
        ) : (
          <Button type="submit" size="icon" aria-label={sendLabel} title={sendLabel} disabled={!canSend} className="ps-orchidea-chat__send">
            <ArrowUp aria-hidden />
          </Button>
        )}
      </div>
      {note ? (
        <p id={noteId} className="ps-orchidea-chat__note">
          {note}
        </p>
      ) : null}
    </form>
  )
}

// ---- stored conversations ---------------------------------------------------------------------

/** A name that becomes a text box on double-click: Enter or leaving the box saves, Escape keeps the old one. */
function useRename(value: string, onRename?: (next: string) => void) {
  const [draft, setDraft] = React.useState<string | null>(null)
  const save = () => {
    if (draft === null) return
    const next = draft.trim()
    setDraft(null)
    if (next && next !== value) onRename?.(next)
  }
  return {
    editing: draft !== null,
    start: () => {
      if (onRename) setDraft(value)
    },
    inputProps: {
      autoFocus: true,
      value: draft ?? '',
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDraft(e.target.value),
      onFocus: (e: React.FocusEvent<HTMLInputElement>) => e.currentTarget.select(),
      onBlur: save,
      onKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter') save()
        if (e.key === 'Escape') setDraft(null)
      },
    },
  }
}

export interface OrchideaChatTitleProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** The conversation's name. */
  title: string
  /** Given: a double-click turns the name into a text box. */
  onRename?: (title: string) => void
  /** The text box's name for screen readers. */
  renameLabel?: string
  /** The hint on the name ("Double-click to rename"). */
  renameHint?: string
  maxLength?: number
}

/** The name of the conversation on show, above its messages; a double-click renames it. */
function OrchideaChatTitle({ title, onRename, renameLabel, renameHint, maxLength = 120, className, ...props }: OrchideaChatTitleProps) {
  const rename = useRename(title, onRename)
  return (
    <div data-slot="orchidea-chat-title" className={cn('ps-orchidea-chat__title', className)} {...props}>
      {rename.editing ? (
        <Input aria-label={renameLabel} maxLength={maxLength} className="ps-orchidea-chat__rename" {...rename.inputProps} />
      ) : (
        <span className="ps-orchidea-chat__title-text" title={onRename ? renameHint : undefined} onDoubleClick={rename.start}>
          {title}
        </span>
      )}
    </div>
  )
}

export interface OrchideaChatConversationProps extends Omit<React.ComponentProps<'div'>, 'title' | 'onClick'> {
  title: string
  /** A quiet note at the right end (the date of the last activity). */
  meta?: React.ReactNode
  /** The conversation on show now. */
  current?: boolean
  disabled?: boolean
  onOpen: () => void
  /** Given: a double-click renames it in place. */
  onRename?: (title: string) => void
  renameLabel?: string
  renameHint?: string
  /** Given: a delete button at the end (the consumer asks for the OK). */
  onDelete?: () => void
  deleteLabel?: string
  maxLength?: number
}

// A double-click is two clicks this close together (system settings reach about half a second).
const DOUBLE_CLICK_MS = 400

/** One stored conversation in a list: open it with a click, rename it with a double-click, delete it. */
function OrchideaChatConversation({
  title,
  meta,
  current = false,
  disabled = false,
  onOpen,
  onRename,
  renameLabel,
  renameHint,
  onDelete,
  deleteLabel,
  maxLength = 120,
  className,
  ...props
}: OrchideaChatConversationProps) {
  const rename = useRename(title, onRename)
  const timer = React.useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  React.useEffect(() => () => clearTimeout(timer.current), [])
  return (
    <div data-slot="orchidea-chat-conversation" data-current={current || undefined} className={cn('ps-orchidea-chat__conversation', className)} {...props}>
      {rename.editing ? (
        <Input aria-label={renameLabel} maxLength={maxLength} className="ps-orchidea-chat__rename" {...rename.inputProps} />
      ) : (
        <button
          type="button"
          className="ps-orchidea-chat__conversation-open"
          title={onRename ? renameHint : undefined}
          disabled={disabled}
          aria-current={current || undefined}
          onClick={(e) => {
            clearTimeout(timer.current)
            // With a rename on offer, a click opens a moment later, so a double-click can rename instead.
            if (!onRename) onOpen()
            else if (e.detail < 2) timer.current = setTimeout(onOpen, DOUBLE_CLICK_MS)
          }}
          onDoubleClick={() => {
            clearTimeout(timer.current)
            rename.start()
          }}
        >
          <span className="ps-orchidea-chat__conversation-title">{title}</span>
          {meta ? <span className="ps-orchidea-chat__meta">{meta}</span> : null}
        </button>
      )}
      {onDelete ? (
        <Button variant="ghost" size="icon" aria-label={deleteLabel} title={deleteLabel} disabled={disabled} onClick={onDelete}>
          <X />
        </Button>
      ) : null}
    </div>
  )
}

export type OrchideaChatDividerProps = React.ComponentProps<'div'>

/** A quiet line across the feed with a few words in it ("Orchidea remembers from here"). */
function OrchideaChatDivider({ className, children, ...props }: OrchideaChatDividerProps) {
  return (
    <div data-slot="orchidea-chat-divider" role="note" className={cn('ps-orchidea-chat__divider', className)} {...props}>
      <span>{children}</span>
    </div>
  )
}

export {
  OrchideaChatTitle,
  OrchideaChatConversation,
  OrchideaChatDivider,
  OrchideaChatRating,
}

export {
  OrchideaChat,
  OrchideaChatHeader,
  OrchideaChatFeed,
  OrchideaChatMessage,
  OrchideaChatSteps,
  OrchideaChatWait,
  OrchideaChatConfirm,
  OrchideaChatActions,
  OrchideaChatSuggestions,
  OrchideaChatLoading,
  OrchideaChatNotice,
  OrchideaChatComposer,
}
