"use client"

import { Hexagon } from 'lucide-react'

import { ClipTrack, type ClipTrackProps } from './clip-track'

export type ShapeTrackProps = Omit<ClipTrackProps, 'kind'>

/**
 * ShapeTrack — a shape/region lane (region blocks). A thin, individually importable wrapper
 * over {@link ClipTrack} with the shape identity. Importing this never pulls the other track
 * types.
 */
export function ShapeTrack({ icon, ...props }: ShapeTrackProps) {
  return <ClipTrack kind="visual" icon={icon ?? <Hexagon className="size-4 flex-none text-primary" />} {...props} />
}
