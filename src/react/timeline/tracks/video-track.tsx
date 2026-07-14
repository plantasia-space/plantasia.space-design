"use client"

import { Video } from 'lucide-react'

import { ClipTrack, type ClipTrackProps } from './clip-track'

export type VideoTrackProps = Omit<ClipTrackProps, 'kind'>

/**
 * VideoTrack — a video lane (clip blocks, optional thumbnail strip via `renderClip`). A
 * thin, individually importable wrapper over {@link ClipTrack}. Importing this never pulls
 * the other track types.
 */
export function VideoTrack({ icon, ...props }: VideoTrackProps) {
  return <ClipTrack kind="visual" icon={icon ?? <Video className="size-4 flex-none text-primary" />} {...props} />
}
