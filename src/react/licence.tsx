'use client'

import { Ban, CircleUserRound, CreativeCommons, Info, Lock, Scale } from 'lucide-react'
import * as React from 'react'

import { Button } from './button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './dialog'
import { Drawer, DrawerContent, DrawerDescription, DrawerHeader, DrawerTitle, DrawerTrigger } from './drawer'
import { Switch } from './switch'
import { useIsMobileNav } from './use-viewport'
import { cn } from './utils'

/**
 * The licence of a work, for every kind: audio, Orbiter, Entangled World, collection,
 * clip. Display only — which licence a work may take is decided on the server; this shows the
 * choice and what the server answered.
 *
 * Two licences are offered: CC BY (others may use and adapt, also to make money, naming the
 * author) and CC BY-NC (the same, not to make money) — so the one choice is Noncommercial.
 */
/** The stored shape (`licenseDetails`) the server keeps for a licence. */
export type LicenceDetails = {
  type?: 'creative-commons' | 'all-rights-reserved'
  ccAttribution?: boolean
  ccNoncommercial?: boolean
  ccNoDerivativeWorks?: boolean
  ccShareAlike?: boolean
}

/** The stored shape for one of the two licences, as the server takes it. */
export function licenceDetailsOf(noncommercial: boolean): Required<LicenceDetails> {
  return {
    type: 'creative-commons',
    ccAttribution: true,
    ccNoncommercial: Boolean(noncommercial),
    ccNoDerivativeWorks: false,
    ccShareAlike: false,
  }
}

/** The code each licence is shown as. */
export const LICENCE_CODES = { ccBy: 'CC-BY-4.0', ccByNc: 'CC-BY-NC-4.0' } as const

export interface LicenceRightsLabels {
  title: React.ReactNode
  currentLicence: React.ReactNode
  noncommercial: React.ReactNode
  noncommercialDesc: React.ReactNode
  /** Shown when a part locks the work to CC BY-NC. */
  locked: React.ReactNode
}

const DEFAULT_LABELS: LicenceRightsLabels = {
  title: 'Licensing & Rights',
  currentLicence: 'Current license:',
  noncommercial: 'Noncommercial',
  noncommercialDesc:
    'Allow others to copy, distribute, display and perform your work and derivative works based upon it but for noncommercial purposes only.',
  locked: 'A part this work uses is CC BY-NC, so this work is too.',
}

export type LicenceRightsProps = React.ComponentProps<'div'> & {
  /** Noncommercial on: CC BY-NC. Off: CC BY. */
  noncommercial: boolean
  onNoncommercialChange?: (noncommercial: boolean) => void
  /** A part of someone else's is CC BY-NC: the switch stays on and cannot be turned off. */
  lockedNoncommercial?: boolean
  disabled?: boolean
  /** The "?" beside the title (the app's guidance dialog). */
  help?: React.ReactNode
  labels?: Partial<LicenceRightsLabels>
}

/**
 * Licensing & Rights: the current licence and the one choice, the Noncommercial switch. The same
 * box on every kind of work, so they all read alike.
 *
 *   <LicenceRights noncommercial={nc} onNoncommercialChange={setNc} help={<Guidance />} labels={t} />
 */
export function LicenceRights({
  noncommercial,
  onNoncommercialChange,
  lockedNoncommercial = false,
  disabled = false,
  help,
  labels,
  className,
  ...props
}: LicenceRightsProps) {
  const l = { ...DEFAULT_LABELS, ...labels }
  const on = lockedNoncommercial || noncommercial
  const switchId = React.useId()
  return (
    <div data-slot="licence-rights" className={cn('min-w-0', className)} {...props}>
      <div className="relative flex min-h-8 items-center justify-center">
        <Scale className="absolute left-0 size-4" aria-hidden />
        <span className="min-w-0 px-10 text-center text-sm font-medium">{l.title}</span>
        {help ? <div className="absolute right-0 flex items-center">{help}</div> : null}
      </div>
      <div className="mt-3 min-w-0 space-y-4">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <CreativeCommons className="size-5 shrink-0" aria-hidden />
          <p className="min-w-0 text-sm text-muted-foreground">
            {l.currentLicence}{' '}
            <code data-slot="licence-code" className="rounded bg-muted px-2 py-1 text-xs">
              {on ? LICENCE_CODES.ccByNc : LICENCE_CODES.ccBy}
            </code>
          </p>
        </div>
        <div className="flex min-w-0 items-center justify-between gap-3">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            <Ban className="mt-0.5 size-5 shrink-0" aria-hidden />
            <div className="min-w-0 flex-1">
              <label htmlFor={switchId} className="text-sm font-medium">
                {l.noncommercial}
              </label>
              <p className="mt-1 text-xs text-muted-foreground">{l.noncommercialDesc}</p>
              {lockedNoncommercial ? (
                <p data-slot="licence-rights-locked" className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground">
                  <Lock className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0">{l.locked}</span>
                </p>
              ) : null}
            </div>
          </div>
          <Switch
            id={switchId}
            checked={on}
            onCheckedChange={(value) => onNoncommercialChange?.(Boolean(value))}
            disabled={disabled || lockedNoncommercial}
          />
        </div>
      </div>
    </div>
  )
}

export interface LicenceGuidanceLabels {
  dialogTitle: React.ReactNode
  dialogDescription: React.ReactNode
  attribution: React.ReactNode
  attributionIncluded: React.ReactNode
  attributionDesc: React.ReactNode
  defaultTitle: React.ReactNode
  defaultDesc: React.ReactNode
  noncommercial: React.ReactNode
  noncommercialOptionDesc: React.ReactNode
  infoNote: React.ReactNode
  /** The sharing rule box; left out when no title is given. */
  sharingRuleTitle?: React.ReactNode
  sharingRuleSubtitle?: React.ReactNode
  sharingGuideLink?: React.ReactNode
}

const DEFAULT_GUIDANCE: LicenceGuidanceLabels = {
  dialogTitle: 'Licensing & rights',
  dialogDescription: 'How Creative Commons licensing works on Plantasia Space.',
  attribution: 'Attribution',
  attributionIncluded: 'Every Creative Commons license includes attribution — anyone using your work must credit you.',
  attributionDesc: 'Others may copy, distribute, display and perform your work, but must always credit you as the artist.',
  defaultTitle: 'The default: CC BY',
  defaultDesc:
    'Your work is published under CC BY: others may use, remix and share it — including commercially — as long as they credit you. The only setting you can change is the Noncommercial switch.',
  noncommercial: 'Noncommercial',
  noncommercialOptionDesc:
    'Optional: turn on the Noncommercial switch to publish under CC BY-NC — your work may then only be used for noncommercial purposes.',
  infoNote:
    'You keep your copyright. By publishing on plantasia.space, you grant Plantasia a limited license to host and display your work, and you grant the public the permissions of the selected Creative Commons license while your content is available on the platform.',
}

/**
 * The "?" beside Licensing & Rights: an info button opening every licensing detail, in a dialog
 * (a drawer on a phone), so the box itself stays down to the one choice.
 */
export function LicenceGuidance({
  labels,
  sharingHref,
  container,
  className,
}: {
  labels?: Partial<LicenceGuidanceLabels>
  /** The sharing guide the sharing-rule box links to. */
  sharingHref?: string
  /** Where the dialog portals to (a themed element); `document.body` by default. */
  container?: HTMLElement | null
  className?: string
}) {
  const [open, setOpen] = React.useState(false)
  const isMobile = useIsMobileNav()
  const l = { ...DEFAULT_GUIDANCE, ...labels }

  const body = (
    <div data-slot="licence-guidance" className="space-y-4">
      <div className="flex items-start gap-2">
        <CircleUserRound className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium">{l.attribution}</p>
          <p className="text-xs text-muted-foreground">{l.attributionIncluded}</p>
          <p className="text-xs text-muted-foreground">{l.attributionDesc}</p>
        </div>
      </div>
      <div className="flex items-start gap-2">
        <CreativeCommons className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium">{l.defaultTitle}</p>
          <p className="text-xs text-muted-foreground">{l.defaultDesc}</p>
        </div>
      </div>
      <div className="flex items-start gap-2">
        <Ban className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium">{l.noncommercial}</p>
          <p className="text-xs text-muted-foreground">{l.noncommercialOptionDesc}</p>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">{l.infoNote}</p>
      {l.sharingRuleTitle ? (
        <div className="space-y-1 rounded-lg border border-primary/30 p-3">
          <p className="text-xs font-medium">{l.sharingRuleTitle}</p>
          {l.sharingRuleSubtitle ? <p className="text-xs text-muted-foreground">{l.sharingRuleSubtitle}</p> : null}
          {sharingHref && l.sharingGuideLink ? (
            <a
              href={sharingHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex text-xs underline underline-offset-2 hover:text-foreground"
            >
              {l.sharingGuideLink}
            </a>
          ) : null}
        </div>
      ) : null}
    </div>
  )

  const trigger = (
    <Button
      variant="ghost"
      size="icon"
      className={cn('size-8 rounded-full', className)}
      aria-label={typeof l.dialogTitle === 'string' ? l.dialogTitle : 'Licensing & rights'}
    >
      <Info className="size-4" />
    </Button>
  )
  const title = (
    <>
      <Scale className="size-4" aria-hidden /> {l.dialogTitle}
    </>
  )

  if (!isMobile) {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>{trigger}</DialogTrigger>
        <DialogContent container={container} className="max-h-[90vh] overflow-y-auto sm:max-w-[500px]">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">{title}</DialogTitle>
            <DialogDescription>{l.dialogDescription}</DialogDescription>
          </DialogHeader>
          {body}
        </DialogContent>
      </Dialog>
    )
  }
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerTrigger asChild>{trigger}</DrawerTrigger>
      <DrawerContent className="max-h-[95vh]">
        <DrawerHeader className="shrink-0 text-left">
          <DrawerTitle className="flex items-center gap-2">{title}</DrawerTitle>
          <DrawerDescription>{l.dialogDescription}</DrawerDescription>
        </DrawerHeader>
        <div className="flex-1 overflow-y-auto px-4 pb-6">{body}</div>
      </DrawerContent>
    </Drawer>
  )
}

/** One author a work credits: who, what they made, and that part's licence. */
export interface LicenceCredit {
  name: React.ReactNode
  /** What they made: "Music", "Entangled World", "Orbiter". */
  role?: React.ReactNode
  /** The licence code of their part ("CC-BY-NC-4.0"); none for the work's own author. */
  licenceCode?: string | null
  /** Their profile, or the part's page. */
  href?: string
}

/**
 * Every author in a work's chain, each with what they made and their part's licence.
 * `renderLink` lets the app use its own router link.
 */
export function LicenceCredits({
  credits,
  title,
  renderLink,
  className,
  ...props
}: React.ComponentProps<'div'> & {
  credits: LicenceCredit[]
  title?: React.ReactNode
  renderLink?: (credit: LicenceCredit, children: React.ReactNode) => React.ReactNode
}) {
  if (!credits.length) return null
  return (
    <div data-slot="licence-credits" className={cn('flex min-w-0 flex-col gap-1 text-sm', className)} {...props}>
      {title ? <p className="text-xs font-medium text-muted-foreground">{title}</p> : null}
      <ul className="flex min-w-0 flex-col gap-0.5">
        {credits.map((credit, i) => {
          const name = <span className="font-medium break-words">{credit.name}</span>
          return (
            <li key={i} data-slot="licence-credit" className="min-w-0 break-words">
              {credit.href && renderLink ? renderLink(credit, name) : credit.href ? <a href={credit.href}>{name}</a> : name}
              {credit.role ? <span className="text-muted-foreground"> · {credit.role}</span> : null}
              {credit.licenceCode ? <span className="text-muted-foreground"> · {credit.licenceCode}</span> : null}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
