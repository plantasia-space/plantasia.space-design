import * as React from 'react'
import { Button } from './button'
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from './card'

export interface UpsellCardProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  title: React.ReactNode
  children?: React.ReactNode
  href: string
  linkLabel: string
}

/** A plan invitation. Presentation only: the host supplies words and destination. */
export function UpsellCard({ title, children, href, linkLabel, ...props }: UpsellCardProps) {
  return (
    <Card data-slot="upsell-card" {...props}>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      {children ? <CardContent>{children}</CardContent> : null}
      <CardFooter><Button asChild><a href={href}>{linkLabel}</a></Button></CardFooter>
    </Card>
  )
}
