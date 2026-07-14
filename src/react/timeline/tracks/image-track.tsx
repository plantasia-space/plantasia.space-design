"use client"

import { Image } from 'lucide-react'

import { ClipTrack, type ClipTrackProps } from './clip-track'

export type ImageTrackProps = Omit<ClipTrackProps, 'kind'>

/**
 * ImageTrack — an image lane (still blocks). A thin, individually importable wrapper over
 * {@link ClipTrack} with the image identity. Importing this never pulls the other track types.
 */
export function ImageTrack({ icon, ...props }: ImageTrackProps) {
  return <ClipTrack kind="visual" icon={icon ?? <Image className="size-4 flex-none text-primary" />} {...props} />
}
