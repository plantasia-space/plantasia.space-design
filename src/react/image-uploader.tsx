'use client'

import * as React from 'react'
import { CloudUpload, Loader2, RefreshCw, Square, X } from 'lucide-react'
import { Button } from './button'
import FourCornerCard from './four-corner-card'
import {
  ImageCropper,
  type ImageCropperLabels,
  type ImageCropperProps,
  type ImageCropperRegenerateResult,
} from './image-cropper'
import { toDataUrlIfNeeded, type FrameShape } from './image-cropper-canvas'
import type { KingdomOption } from './kingdom-selector'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { cn } from './utils'

/** Every string the uploader renders. `{token}`s are filled in; anything omitted falls back to
 *  the English default below. The package ships no i18n, so an app passes its own translations. */
export interface ImageUploaderLabels {
  placeholderTitle: string
  placeholderSubtitle: string
  uploading: string
  regenerating: string
  regenerate: string
  stopRegeneration: string
  remove: string
  imageAlt: string
  /** `{maxMb}` */
  fileTooLarge: string
  /** `{min}`, `{width}`, `{height}` */
  imageTooSmall: string
  invalidImage: string
  regenerateFailed: string
  uploadFailed: string
}

const DEFAULT_LABELS: ImageUploaderLabels = {
  placeholderTitle: 'Drop or choose an image',
  placeholderSubtitle: 'Click or drag and drop',
  uploading: 'Uploading…',
  regenerating: 'Regenerating…',
  regenerate: 'Regenerate image',
  stopRegeneration: 'Stop regenerating',
  remove: 'Remove image',
  imageAlt: 'Uploaded image',
  fileTooLarge: 'This file is larger than {maxMb} MB.',
  imageTooSmall:
    'Image too small for cropping. Need at least {min}px on the shortest side. Current: {width}×{height}',
  invalidImage: 'Invalid image file',
  regenerateFailed: 'Regeneration failed',
  uploadFailed: 'Upload failed',
}

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m))

/** Why the uploader refused or failed — lets an app pick how to tell the person. */
export type ImageUploaderErrorKind = 'size' | 'dimensions' | 'invalid' | 'regenerate' | 'upload'

/** What the app's `upload` gets besides the cropped file. */
export interface ImageUploadContext {
  /** The same crop as a data URL, for apps whose transport takes one. */
  dataUrl: string
  /** Report upload progress, 0–1. */
  onProgress: (fraction: number) => void
  /** Aborted when the uploader unmounts or the person removes the image mid-upload. */
  signal: AbortSignal
  /** What the last regenerate returned alongside its URL, if the image came from one. */
  reference?: unknown
}

export type ImageUploaderUploadResult = void | { url?: string | null }

const DEFAULT_ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'

const FRAME_SHAPE_CLASS: Record<FrameShape, string> = {
  circle: 'rounded-full',
  square: 'rounded-none',
  rectangle: 'rounded-lg',
  hexagon: 'hexagon-mask',
  diamond: 'diamond-frame',
}

const CORNER = { idle: '#d1d5db', active: '#eab308', done: 'var(--color-border-2)' }

const CONTROLS_PLACEMENT = {
  inside: '',
  above: 'sm:top-1 sm:-translate-y-10 sm:right-2',
  beside: 'sm:left-full sm:top-full sm:-translate-y-12 sm:mt-2 sm:ml-2 sm:right-auto',
} as const
const CONTROLS_PLACEMENT_LOCKED = {
  inside: '',
  above: 'top-1 -translate-y-10 right-2',
  beside: 'left-full top-full -translate-y-12 mt-2 ml-2 right-auto',
} as const

export interface ImageUploaderProps {
  /** The current image, shown until the person picks another. */
  value?: string | null
  /**
   * Send the cropped image. The app owns the network; the uploader shows progress, keeps the crop on
   * screen while it runs, and reports a rejection through `onError`. Resolve with `{ url }` to show
   * the stored image instead of the local crop.
   */
  upload: (file: File, ctx: ImageUploadContext) => Promise<ImageUploaderUploadResult>
  onRemove?: () => void
  /** Validation and failures. Without it the uploader shows the message under the frame. */
  onError?: (message: string, kind: ImageUploaderErrorKind) => void

  /** Draw a replacement image (from a library, a generator…). It always opens in the cropper. */
  onRegenerate?: (context: { kingdom?: string }) => ImageCropperRegenerateResult | Promise<ImageCropperRegenerateResult>
  /** Called when the person stops a regenerate that is still running. */
  onRegenerateStop?: () => void
  /** Source categories for the regenerate, offered inside the cropper too. */
  kingdomOptions?: KingdomOption[]
  kingdom?: string
  onKingdomChange?: (value: string) => void
  kingdomVariant?: 'dropdown' | 'icons'

  /** Crop and frame aspect (width / height). */
  aspect?: number
  /** The frame the image is shown in, here and in the cropper. */
  frameShape?: FrameShape
  cropShape?: ImageCropperProps['cropShape']
  /** Cut the frame shape out of the exported pixels. Default: every shape but the circle, which is
   *  stored square and shown round. */
  maskOutput?: boolean
  /** Smallest acceptable source, in pixels — checked on the shortest side before cropping. */
  minWidth?: number
  minHeight?: number
  /** Largest acceptable file, in bytes. */
  maxBytes?: number
  /** The file input's `accept`. */
  accept?: string
  maxOutputEdge?: number
  outputMimeType?: string
  outputQuality?: number
  /** Preferred name for the uploaded file; otherwise the picked file's or the regenerated image's. */
  fileName?: string

  disabled?: boolean
  placeholder?: { title?: string; subtitle?: string }
  /** An info affordance beside the controls and in the cropper, given the last regenerate's reference. */
  guidance?: (reference: unknown) => React.ReactNode
  /** Classes on the frame itself (border, entity frame). */
  frameClassName?: string
  /** Draw the four-corner status frame around the image (default true). */
  fourCornerFrame?: boolean
  /** Where the control row sits from `sm` up; on phones it is always inside the top-right corner. */
  controlsPlacement?: keyof typeof CONTROLS_PLACEMENT
  stackControlsOnMobile?: boolean
  /** Keep `controlsPlacement` on phones too. */
  lockControlsPosition?: boolean
  /** Portal target for the cropper and tooltips, so they wear a themed scope's tokens. */
  container?: HTMLElement | null
  labels?: Partial<ImageUploaderLabels>
  cropperLabels?: Partial<ImageCropperLabels>
  className?: string
}

type Source = { image: string; fileName?: string; reference?: unknown }

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(reader.error)
    reader.readAsDataURL(file)
  })
}

function measure(file: File): Promise<{ width: number; height: number } | null> {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(null)
    }
    img.src = url
  })
}

/** The name a regenerated image uploads under: the handler's own, else the URL's basename. */
function nameFromUrl(url: string): string | undefined {
  try {
    const base = new URL(url).pathname.split('/').pop() || ''
    return base ? base.replace(/[^a-zA-Z0-9._-]/g, '_') : undefined
  } catch {
    return undefined
  }
}

/** Swap (or add) the extension so the stored name matches the exported type. */
function withExtension(name: string, mime: string): string {
  const ext = mime === 'image/jpeg' ? 'jpg' : mime.split('/')[1] || 'png'
  return `${name.replace(/\.[a-z0-9]{2,5}$/i, '')}.${ext}`
}

function IconAction({
  label,
  onClick,
  disabled,
  container,
  children,
}: {
  label: string
  onClick: () => void
  disabled?: boolean
  container?: HTMLElement | null
  children: React.ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="h-8 w-8 p-0"
          onClick={onClick}
          disabled={disabled}
          aria-label={label}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent container={container}>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * Pick, drop or regenerate an image, crop it, and hand the crop to the app to upload — the image
 * field every entity form uses (covers, avatars, banners). Every image passes through the
 * `ImageCropper` first, whether it came from disk or from `onRegenerate`.
 *
 * Presentation only: validation (size, minimum dimensions), the cropper, the drop target, progress
 * and the four-corner status frame live here; where the bytes go is the app's `upload`.
 */
export function ImageUploader({
  value,
  upload,
  onRemove,
  onError,
  onRegenerate,
  onRegenerateStop,
  kingdomOptions,
  kingdom,
  onKingdomChange,
  kingdomVariant,
  aspect = 1,
  frameShape = 'square',
  cropShape,
  maskOutput,
  minWidth = 0,
  minHeight = 0,
  maxBytes,
  accept = DEFAULT_ACCEPT,
  maxOutputEdge,
  outputMimeType = 'image/png',
  outputQuality,
  fileName,
  disabled = false,
  placeholder,
  guidance,
  frameClassName,
  fourCornerFrame = true,
  controlsPlacement = 'beside',
  stackControlsOnMobile = true,
  lockControlsPosition = false,
  container,
  labels: labelsProp,
  cropperLabels,
  className,
}: ImageUploaderProps) {
  const t = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labelsProp }), [labelsProp])
  const inputRef = React.useRef<HTMLInputElement | null>(null)
  const [source, setSource] = React.useState<Source | null>(null)
  const [preview, setPreview] = React.useState<string | null>(null)
  const [progress, setProgress] = React.useState<number | null>(null)
  const [regenerating, setRegenerating] = React.useState(false)
  const [dragOver, setDragOver] = React.useState(false)
  const [reference, setReference] = React.useState<unknown>(undefined)
  const [inlineError, setInlineError] = React.useState<string | null>(null)
  const inflight = React.useRef<AbortController | null>(null)
  // A regenerate the person stopped must not open the cropper when it finally answers.
  const regenerateRun = React.useRef(0)

  React.useEffect(() => () => inflight.current?.abort(), [])
  // A new stored value replaces the local crop.
  React.useEffect(() => setPreview(null), [value])

  const uploading = progress !== null
  const busy = uploading || regenerating

  const fail = React.useCallback(
    (message: string, kind: ImageUploaderErrorKind) => {
      if (onError) onError(message, kind)
      else setInlineError(message)
    },
    [onError],
  )

  const acceptFile = React.useCallback(
    async (file: File | undefined) => {
      if (!file || disabled || busy) return
      setInlineError(null)
      if (maxBytes && file.size > maxBytes) {
        fail(fill(t.fileTooLarge, { maxMb: Math.round((maxBytes / (1024 * 1024)) * 10) / 10 }), 'size')
        return
      }
      if (file.type !== 'image/svg+xml') {
        const size = await measure(file)
        if (!size) {
          fail(t.invalidImage, 'invalid')
          return
        }
        const min = Math.min(minWidth || Infinity, minHeight || Infinity)
        if (Number.isFinite(min) && Math.min(size.width, size.height) < min) {
          fail(fill(t.imageTooSmall, { min, width: size.width, height: size.height }), 'dimensions')
          return
        }
      }
      try {
        setReference(undefined)
        setSource({ image: await readAsDataUrl(file), fileName: file.name })
      } catch {
        fail(t.invalidImage, 'invalid')
      }
    },
    [disabled, busy, maxBytes, minWidth, minHeight, fail, t],
  )

  const regenerate = React.useCallback(async () => {
    if (!onRegenerate || busy) return
    const run = ++regenerateRun.current
    setInlineError(null)
    setRegenerating(true)
    try {
      const result = await onRegenerate({ kingdom })
      if (run !== regenerateRun.current) return
      const url = typeof result === 'string' ? result : result && typeof result === 'object' ? result.url : undefined
      if (!url || !url.trim()) return
      const nextReference = result && typeof result === 'object' ? result.reference : undefined
      const nextName = (result && typeof result === 'object' && result.fileName) || nameFromUrl(url)
      // Read it in now: the cropper exports from a canvas, which a cross-origin image would taint.
      const image = await toDataUrlIfNeeded(url)
      if (run !== regenerateRun.current) return
      setReference(nextReference)
      setSource({ image, fileName: nextName, reference: nextReference })
    } catch (err) {
      if (run === regenerateRun.current) fail((err as Error)?.message || t.regenerateFailed, 'regenerate')
    } finally {
      if (run === regenerateRun.current) setRegenerating(false)
    }
  }, [onRegenerate, busy, kingdom, fail, t])

  // A regenerate inside the cropper swaps the picture there; the name and reference the upload is
  // sent with follow it once the cropper has adopted it, or the crop would go up under the previous
  // file's name.
  const followCropperRegenerate = React.useCallback(
    (result: Exclude<ImageCropperRegenerateResult, void>) => {
      const url = typeof result === 'string' ? result : result.url
      const nextReference = typeof result === 'object' ? result.reference : undefined
      const nextName = (typeof result === 'object' && result.fileName) || nameFromUrl(url)
      setReference(nextReference)
      setSource((current) => (current ? { ...current, fileName: nextName, reference: nextReference } : current))
    },
    [],
  )

  const stopRegenerate = React.useCallback(() => {
    regenerateRun.current++
    setRegenerating(false)
    onRegenerateStop?.()
  }, [onRegenerateStop])

  const applyCrop = React.useCallback(
    async (dataUrl: string) => {
      const picked = source
      setSource(null)
      if (!picked) return
      const ctrl = new AbortController()
      inflight.current?.abort()
      inflight.current = ctrl
      setPreview(dataUrl)
      setProgress(0)
      try {
        const type = dataUrl.slice(5, dataUrl.indexOf(';')) || outputMimeType
        const name = withExtension(fileName || picked.fileName || 'image', type)
        const blob = await (await fetch(dataUrl)).blob()
        const file = new File([blob], name, { type })
        const result = await upload(file, {
          dataUrl,
          signal: ctrl.signal,
          reference: picked.reference,
          onProgress: (fraction) => {
            if (!ctrl.signal.aborted) setProgress(fraction)
          },
        })
        if (ctrl.signal.aborted) return
        if (result && result.url) setPreview(result.url)
      } catch (err) {
        if (ctrl.signal.aborted) return
        setPreview(null)
        fail((err as Error)?.message || t.uploadFailed, 'upload')
      } finally {
        if (inflight.current === ctrl) {
          inflight.current = null
          setProgress(null)
        }
      }
    },
    [source, outputMimeType, fileName, upload, fail, t],
  )

  const remove = React.useCallback(() => {
    if (disabled) return
    inflight.current?.abort()
    inflight.current = null
    setProgress(null)
    setPreview(null)
    setReference(undefined)
    setInlineError(null)
    onRemove?.()
  }, [disabled, onRemove])

  const shown = preview || value || ''
  const cornerColors = dragOver || uploading || (regenerating && !source)
    ? CORNER.active
    : source
      ? CORNER.active
      : shown
        ? CORNER.done
        : CORNER.idle
  const shapeClass = FRAME_SHAPE_CLASS[frameShape]

  const frame = (
    <div
      data-slot="image-uploader-frame"
      className={cn(
        'relative w-full h-full overflow-hidden bg-background',
        shapeClass,
        frameShape === 'diamond' && 'diamond-wrapper p-1',
        frameClassName,
      )}
      style={{ aspectRatio: `${aspect} / 1`, maxWidth: '100%', ...(frameShape === 'circle' ? {} : { minHeight: 160 }) }}
      onDragOver={(e) => {
        e.preventDefault()
        if (!disabled && !uploading) setDragOver(true)
      }}
      onDragLeave={(e) => {
        e.preventDefault()
        setDragOver(false)
      }}
      onDrop={(e) => {
        e.preventDefault()
        setDragOver(false)
        if (!disabled && !uploading) void acceptFile(e.dataTransfer.files?.[0])
      }}
    >
      {shown ? (
        <>
          <img src={shown} alt={t.imageAlt} className="w-full h-full object-cover" />
          {busy && (
            <div className={cn('absolute inset-0 bg-black/50 flex flex-col items-center justify-center', shapeClass)}>
              <Loader2 className="w-8 h-8 text-white animate-spin mb-2" aria-hidden />
              <p className="text-sm text-white" role="status">
                {uploading ? t.uploading : t.regenerating}
              </p>
            </div>
          )}
        </>
      ) : (
        <button
          type="button"
          disabled={disabled || uploading}
          className="w-full h-full flex flex-col items-center justify-center cursor-pointer hover:bg-muted/50 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          onClick={() => inputRef.current?.click()}
        >
          {busy ? (
            <>
              <Loader2 className="w-8 h-8 text-muted-foreground animate-spin mb-2" aria-hidden />
              <span className="text-sm text-muted-foreground" role="status">
                {uploading ? t.uploading : t.regenerating}
              </span>
            </>
          ) : (
            <>
              <CloudUpload className="w-8 h-8 text-muted-foreground mb-2" aria-hidden />
              <span className="text-sm text-center text-foreground font-medium">
                {placeholder?.title ?? t.placeholderTitle}
              </span>
              <span className="text-xs text-center text-muted-foreground mt-1">
                {placeholder?.subtitle ?? t.placeholderSubtitle}
              </span>
            </>
          )}
        </button>
      )}
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        className="hidden"
        disabled={disabled || uploading}
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          void acceptFile(file)
        }}
      />
    </div>
  )

  return (
    <TooltipProvider>
      <div data-slot="image-uploader" className={cn('relative max-w-full overflow-visible', className)}>
        {fourCornerFrame ? (
          <FourCornerCard
            className="block w-full h-full"
            cornerColors={cornerColors}
            connectHorizontal={dragOver || uploading || (regenerating && !source)}
            connectVertical={Boolean(source) && !dragOver && !uploading}
            rounded={false}
          >
            {frame}
          </FourCornerCard>
        ) : (
          frame
        )}
        <div
          data-slot="image-uploader-controls"
          className={cn(
            'absolute right-2 top-2 z-10 flex items-center gap-2',
            stackControlsOnMobile
              ? 'max-sm:flex-col max-sm:items-end max-sm:gap-1.5'
              : 'max-sm:flex-row max-sm:items-center',
            lockControlsPosition ? CONTROLS_PLACEMENT_LOCKED[controlsPlacement] : CONTROLS_PLACEMENT[controlsPlacement],
          )}
        >
          {onRegenerate &&
            (regenerating ? (
              <IconAction label={t.stopRegeneration} onClick={stopRegenerate} disabled={disabled || uploading} container={container}>
                <Square className="w-4 h-4 text-red-500 animate-spin" />
              </IconAction>
            ) : (
              <IconAction label={t.regenerate} onClick={() => void regenerate()} disabled={disabled || uploading} container={container}>
                <RefreshCw className="w-4 h-4" />
              </IconAction>
            ))}
          {guidance && <div className="shrink-0">{guidance(reference)}</div>}
          {shown && !disabled && !uploading && (
            <IconAction label={t.remove} onClick={remove} container={container}>
              <X className="w-4 h-4 text-red-500" />
            </IconAction>
          )}
        </div>
        {inlineError && (
          <p role="alert" className="mt-2 text-sm text-destructive">
            {inlineError}
          </p>
        )}
        {source && (
          <ImageCropper
            open
            image={source.image}
            aspect={aspect}
            cropShape={cropShape}
            frameShape={frameShape}
            maskOutput={maskOutput ?? frameShape !== 'circle'}
            minOutputWidth={minWidth}
            minOutputHeight={minHeight}
            maxOutputEdge={maxOutputEdge}
            outputMimeType={outputMimeType}
            outputQuality={outputQuality}
            onCropComplete={(dataUrl) => void applyCrop(dataUrl)}
            onCancel={() => setSource(null)}
            onRegenerate={onRegenerate}
            onRegenerated={followCropperRegenerate}
            kingdomOptions={kingdomOptions}
            kingdom={kingdom}
            onKingdomChange={onKingdomChange}
            kingdomVariant={kingdomVariant}
            guidance={guidance ? guidance(reference) : undefined}
            container={container}
            labels={cropperLabels}
          />
        )}
      </div>
    </TooltipProvider>
  )
}
