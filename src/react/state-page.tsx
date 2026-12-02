import * as React from 'react'
import { cn } from './utils'

export interface StatePageProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** Shown large in the disc above the title, usually the entity's icon. */
  icon?: React.ReactNode
  title: React.ReactNode
  /**
   * Heading level of the title. Defaults to `h3`; a page where this is the main content
   * (a route's not-found or no-access page) passes `h1`.
   */
  titleAs?: 'h1' | 'h2' | 'h3'
  description?: React.ReactNode
  /** The ways on from here (go back, try again, create one), in a centred row. */
  actions?: React.ReactNode
  /** Small print under the actions, such as the entity's id. */
  footer?: React.ReactNode
}

/**
 * A whole page that says why an entity cannot be shown here (not found, no access, archived,
 * still processing) and offers the ways on. Data-free: the app words it and wires the actions.
 * It centres itself in whatever height its container gives it.
 */
export function StatePage({
  icon,
  title,
  titleAs: Title = 'h3',
  description,
  actions,
  footer,
  className,
  ...props
}: StatePageProps) {
  return (
    <div
      data-slot="state-page"
      className={cn('flex min-h-full w-full items-center justify-center px-4 py-10', className)}
      {...props}
    >
      <div className="w-full max-w-md space-y-6 pt-4 text-center md:max-w-4xl">
        {icon && (
          <div
            data-slot="state-page-icon"
            className="mx-auto flex h-32 w-32 items-center justify-center rounded-full bg-primary text-background [&>*]:size-16"
          >
            {icon}
          </div>
        )}
        <div>
          <Title className="mb-2 text-xl font-semibold text-foreground">{title}</Title>
          {description && <div className="text-muted-foreground">{description}</div>}
        </div>
        {actions && (
          <div data-slot="state-page-actions" className="flex flex-wrap justify-center gap-4 pt-2">
            {actions}
          </div>
        )}
        {footer && <div className="text-xs text-muted-foreground">{footer}</div>}
      </div>
    </div>
  )
}
