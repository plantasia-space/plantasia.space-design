'use client';

import * as React from 'react';

import type { FrameEntity } from './four-corner-card';
import { OfficialMark } from './official-mark';
import { WORLD_COVER_POSITION, entityFrameClass } from './entity-frames';
import { cn } from './utils';

const IMAGE_SHAPE_CLASS = { circle: 'rounded-full', square: 'rounded-md' } as const;

export type EntityImageShape = keyof typeof IMAGE_SHAPE_CLASS;

export interface EntityThumbProps {
  /** The picture; none (or a broken one) shows `fallback`. */
  src?: string | null;
  alt: string;
  /** CSS `object-position` for the picture inside its frame (a World's default keeps its subject). */
  position?: string;
  /** The entity the picture belongs to: it takes that entity's frame from the shared frame table. */
  entity?: FrameEntity;
  /** For non-entity pictures (people): circle or rounded square. Ignored when `entity` is set. */
  shape?: EntityImageShape;
  /** A border around a non-entity picture. Ignored when `entity` is set: the frame owns its edge. */
  bordered?: boolean;
  /** Shown in the frame when there is no picture, or it fails to load (an entity glyph, say). */
  fallback?: React.ReactNode;
  /** The picture failed to load: show `fallback` instead. */
  broken?: boolean;
  /** Called when the picture fails to load, so the caller can set `broken`. */
  onBroken?: () => void;
  /** Size it here (e.g. `h-9 w-9`). */
  className?: string;
}

/**
 * A small cover. With `entity` it sits in that entity's frame from the shared frame table, so an
 * audio is a square, an Orbiter a hexagon, a World a circle, a collection a diamond, wherever it shows.
 * Without one it is a plain circle or rounded square, for people and other non-entity images.
 */
export function EntityThumb({
  src,
  alt,
  position,
  entity,
  shape = 'circle',
  bordered = false,
  fallback,
  broken = false,
  onBroken,
  className,
}: EntityThumbProps) {
  const showImage = Boolean(src) && !broken;
  if (entity) {
    // An imageless World keeps a plain tile: the circle frame forces a transparent background,
    // which would erase the glyph standing in for the picture.
    const frame = entity === 'world' && !showImage ? null : entityFrameClass(entity);
    const objectPosition = position ?? (entity === 'world' ? WORLD_COVER_POSITION : undefined);
    return (
      <div
        className={cn(
          'relative flex items-center justify-center overflow-hidden bg-muted',
          frame ?? IMAGE_SHAPE_CLASS.square,
          className,
        )}
      >
        {showImage ? (
          <img
            src={src!}
            alt={alt}
            className="h-full w-full object-cover"
            style={objectPosition ? { objectPosition } : undefined}
            onError={onBroken}
          />
        ) : (
          fallback
        )}
      </div>
    );
  }
  const shapeClass = IMAGE_SHAPE_CLASS[shape];
  const borderClass = bordered ? 'border border-border' : '';
  if (showImage) {
    return (
      <img
        src={src!}
        alt={alt}
        className={cn('object-cover', borderClass, shapeClass, className)}
        style={position ? { objectPosition: position } : undefined}
        onError={onBroken}
      />
    );
  }
  return (
    <div className={cn('flex items-center justify-center bg-muted', borderClass, shapeClass, className)}>
      {fallback}
    </div>
  );
}

export interface EntityPreviewRowProps extends Omit<React.ComponentProps<'div'>, 'title'> {
  /** The entity the cover belongs to: the cover takes that entity's frame. */
  entity?: FrameEntity;
  imageUrl?: string | null;
  /** Alt text for the cover; defaults to the title when it is a string. */
  imageAlt?: string;
  /** CSS `object-position` for the cover inside its frame. */
  imagePosition?: string;
  /** For non-entity images (people, avatars): circle or rounded square. Ignored when `entity` is set. */
  imageShape?: EntityImageShape;
  /** A border around a non-entity image. Ignored when `entity` is set: the frame owns its edge. */
  imageBordered?: boolean;
  /** Shown inside the frame when there is no image, or it fails to load. */
  imageFallback?: React.ReactNode;
  title: React.ReactNode;
  /** Renders the official mark next to the title. */
  official?: boolean;
  subtitle?: React.ReactNode;
  /** Small uppercase line under the subtitle. */
  meta?: React.ReactNode;
  /** Longer text, clamped to two lines. */
  description?: React.ReactNode;
  /** At the row's end: a clear button, a switch… */
  trailing?: React.ReactNode;
  /** Replaces the cover and text; `trailing` stays. */
  children?: React.ReactNode;
}

/** A compact card for one picked thing: its cover, title and subtitle, and an action at the end. */
export function EntityPreviewRow({
  entity,
  imageUrl,
  imageAlt,
  imagePosition,
  imageShape = 'circle',
  imageBordered = false,
  imageFallback,
  title,
  official = false,
  subtitle,
  meta,
  description,
  trailing,
  children,
  className,
  ...props
}: EntityPreviewRowProps) {
  const [failedSrc, setFailedSrc] = React.useState<string | null>(null);
  return (
    <div
      data-slot="entity-preview-row"
      className={cn('flex min-w-0 max-w-full items-start justify-between gap-3 rounded-md px-3 py-3', className)}
      {...props}
    >
      {children ?? (
        <div className="flex min-w-0 items-start gap-3">
          <EntityThumb
            src={imageUrl}
            alt={imageAlt ?? (typeof title === 'string' ? title : '')}
            position={imagePosition}
            entity={entity}
            shape={imageShape}
            bordered={imageBordered}
            fallback={imageFallback}
            broken={Boolean(imageUrl) && failedSrc === imageUrl}
            onBroken={() => setFailedSrc(imageUrl ?? null)}
            className="h-12 w-12 flex-shrink-0"
          />
          <div className="flex min-w-0 flex-col gap-1">
            <span className="flex min-w-0 items-center gap-2 text-sm font-medium">
              {official ? <OfficialMark variant="inline" /> : null}
              <span className="min-w-0 truncate">{title}</span>
            </span>
            {subtitle ? (
              <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">{subtitle}</span>
            ) : null}
            {meta ? (
              <span className="text-[11px] uppercase tracking-wide text-muted-foreground">{meta}</span>
            ) : null}
            {description ? (
              <span className="line-clamp-2 break-words text-xs text-muted-foreground">{description}</span>
            ) : null}
          </div>
        </div>
      )}
      {trailing}
    </div>
  );
}
