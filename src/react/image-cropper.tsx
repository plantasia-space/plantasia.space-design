'use client'

import * as React from 'react'
import Cropper from 'react-easy-crop'
import {
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpLeft,
  ArrowUpRight,
  Crop as CropIcon,
  FlipHorizontal,
  FlipVertical,
  Circle as CircleIcon,
  Diamond as DiamondIcon,
  Hexagon as HexagonIcon,
  Image as ImageIcon,
  RectangleHorizontal,
  RefreshCw,
  RotateCcw,
  RotateCw,
  Square,
  ZoomIn,
} from 'lucide-react'
import { Button } from './button'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './dialog'
import FourCornerCard from './four-corner-card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from './tooltip'
import { ValueSlider } from './arrow/arrow-value-slider'
import { useCanHover } from './use-can-hover'
import { KingdomSelector, type KingdomOption } from './kingdom-selector'
import {
  cropImage,
  createImage,
  getFlippedImage,
  getFractalMirrorStepImage,
  getFractalMirrorStepImageInRect,
  toDataUrlIfNeeded,
  type Area,
  type FractalMode,
  type FrameShape,
  type Point,
} from './image-cropper-canvas'
import { cn } from './utils'

export type { Area, FrameShape, Point } from './image-cropper-canvas'

/** Every string the cropper renders. The package ships no i18n, so an app passes its own
 *  translations; anything omitted falls back to the English default below. */
export interface ImageCropperLabels {
  title: string
  apply: string
  cancel: string
  reset: string
  zoom: string
  rotate: string
  regenerate: string
  flipLabel: string
  flipHorizontal: string
  flipVertical: string
  mirrorLabel: string
  mirrorModeImage: string
  mirrorModeViewport: string
  toggleMirrorSpace: string
  mirrorVert: string
  mirrorHoriz: string
  mirrorDiagRight: string
  mirrorDiagLeft: string
  /** Accessible name for the in-cropper source picker. */
  sourceLabel: string
  /** Accessible name for the in-cropper shape picker, and one label per shape. */
  shapeLabel: string
  shapeSquare: string
  shapeRectangle: string
  shapeCircle: string
  shapeDiamond: string
  shapeHexagon: string
  regenerateFailed: string
  regenerateEmpty: string
  regenerateLoadFailed: string
  /** Shown when Apply cannot export the crop — most often a remote image that is not CORS-readable. */
  applyFailed: string
  /** Shown when the image itself cannot be loaded into the cropper. */
  imageLoadFailed: string
}

const DEFAULT_LABELS: ImageCropperLabels = {
  title: 'Crop image',
  apply: 'Apply',
  cancel: 'Cancel',
  reset: 'Reset',
  zoom: 'Zoom',
  rotate: 'Rotate',
  regenerate: 'Regenerate',
  flipLabel: 'Flip',
  flipHorizontal: 'Flip horizontally',
  flipVertical: 'Flip vertically',
  mirrorLabel: 'Mirror',
  mirrorModeImage: 'Mirroring the whole image',
  mirrorModeViewport: 'Mirroring the crop area',
  toggleMirrorSpace: 'Toggle mirror area',
  mirrorVert: 'Mirror vertically',
  mirrorHoriz: 'Mirror horizontally',
  mirrorDiagRight: 'Mirror diagonally right',
  mirrorDiagLeft: 'Mirror diagonally left',
  sourceLabel: 'Image source',
  shapeLabel: 'Shape',
  shapeSquare: 'Square',
  shapeRectangle: 'Rectangle',
  shapeCircle: 'Circle',
  shapeDiamond: 'Diamond',
  shapeHexagon: 'Hexagon',
  regenerateFailed: 'Regenerate failed. Please try again.',
  regenerateEmpty: 'No image returned from regenerate.',
  regenerateLoadFailed: 'Failed to load new image. Please try again.',
  applyFailed: 'Could not save this crop. Please try again, or pick another image.',
  imageLoadFailed: 'Could not load this image.',
}

/** What a regenerate handler may hand back: a URL, or that URL plus the caller's own metadata. */
export type ImageCropperRegenerateResult =
  | void
  | string
  | { url: string; reference?: unknown; fileName?: string }

export interface ImageCropperProps {
  /** Data URL or image URL to crop. A remote URL must be CORS-readable or the canvas taints. */
  image: string
  /**
   * Crop aspect (width / height). Lock it to the format the output must match, or pass `'source'`
   * to use the image's own ratio — which is as close to a free crop as this gets, since the crop
   * box is always a fixed ratio (you pan and zoom the image behind it). A non-rectangular
   * `frameShape` overrides this with 1:1, because a circle in a wide box is an ellipse.
   */
  aspect?: number | 'source'
  open: boolean
  /** Receives the cropped result as a data URL. */
  onCropComplete: (croppedImageUrl: string) => void
  /**
   * An error the caller hit AFTER Apply — typically its upload of the crop failed. Shown in the same
   * alert line as the cropper's own errors, so the dialog can stay open with the crop intact and the
   * user can simply try again.
   */
  error?: string | null
  /**
   * The caller is working on the result (uploading the crop). Every control, Cancel and Apply are
   * disabled and the dialog cannot be dismissed, so nothing changes under a save in progress.
   */
  busy?: boolean
  onCancel: () => void
  minZoom?: number
  maxZoom?: number
  cropShape?: 'rect' | 'round'
  showGrid?: boolean
  /** Shape drawn over the crop area, and masked into the output for circle/diamond/hexagon.
   *  Controlled when `onFrameShapeChange` is given; otherwise the cropper owns it from here on. */
  frameShape?: FrameShape
  /**
   * Offer an in-cropper shape picker with these shapes. Without it the cropper keeps whatever
   * `frameShape` says, which is right where the shape is decided by the entity (a round avatar)
   * rather than by the person cropping.
   */
  shapeOptions?: FrameShape[]
  onFrameShapeChange?: (shape: FrameShape) => void
  /** Floor for the output size, from the image guidelines. Ignored when `outputWidth`/`outputHeight`
   *  are both set. */
  minOutputWidth?: number
  minOutputHeight?: number
  /** Exact output size. Both together resample the crop to precisely these pixels — how a caller
   *  guarantees the result matches a required format. Pass the matching `aspect` too. */
  outputWidth?: number
  outputHeight?: number
  /** Cap the longest edge of the output, scaling down (never up) past it. Keeps a crop of a large
   *  image inside an upload limit. Ignored when `outputWidth`/`outputHeight` are both set. */
  maxOutputEdge?: number
  /** Stroke the masked edge of a circle/diamond/hexagon. Off by default — the border is baked
   *  into the exported pixels, so set it only where that outline is the design. */
  maskBorderColor?: string
  maskBorderWidth?: number
  /**
   * Cut a circle/diamond/hexagon `frameShape` out of the exported pixels (transparent outside it).
   * On by default. Turn it off where the shape is only how the image is DISPLAYED — a round avatar
   * that is stored square and rendered through CSS — so the saved file keeps its full corners.
   */
  maskOutput?: boolean
  /** Encoded output. PNG (the default) keeps the alpha a diamond/hexagon mask cuts. */
  outputMimeType?: string
  outputQuality?: number

  /**
   * Fetch a replacement image without leaving the cropper. The selected source (see
   * `kingdomOptions`) is passed in, so the same handler can serve the picker inside the cropper and
   * the one outside it.
   */
  onRegenerate?: (context: { kingdom?: string }) => ImageCropperRegenerateResult | Promise<ImageCropperRegenerateResult>
  /** Called once a regenerated image has loaded and replaced the picture — with what `onRegenerate`
   *  returned — so a caller can follow it (its file name, its reference). Not called when the new
   *  image fails to load: the cropper then keeps the previous picture. */
  onRegenerated?: (result: Exclude<ImageCropperRegenerateResult, void>) => void
  /** Show the regenerate control on touch devices too. Off by default: regeneration is a
   *  deliberate desktop-side action and the mobile control row is already full. */
  regenerateOnMobile?: boolean

  /**
   * Source categories for the in-cropper picker — kingdoms today, any growing library later.
   * Rendered only alongside `onRegenerate`, since picking a source with nothing to fetch does
   * nothing.
   */
  kingdomOptions?: KingdomOption[]
  /** Controlled selection. Leave it out and the cropper holds its own, seeded from the first option
   *  — which is what lets the same picker appear inside and outside without the two drifting. */
  kingdom?: string
  onKingdomChange?: (value: string) => void
  /** `dropdown` (the default) scales as the catalogue grows; `icons` is the compact strip. */
  kingdomVariant?: 'dropdown' | 'icons'

  /** Slot beside the regenerate control — an app's guidance/info affordance, which needs app-only
   *  knowledge (entity type, image type, references) the package does not have. */
  guidance?: React.ReactNode
  /** Radix Portal container for the dialog and its popovers. Pass a themed scope element so they
   *  inherit that scope's tokens instead of the host document's theme. */
  container?: HTMLElement | null
  labels?: Partial<ImageCropperLabels>
  className?: string
}

/**
 * Crop an image to a fixed aspect, with zoom, rotation, flips and kaleidoscope mirroring — and,
 * optionally, regenerate the source from a chosen category without closing the dialog.
 *
 * The transforms are destructive by design: each flip/mirror bakes a new data URL into
 * `displayImage`, so they stack, and Reset returns to `baseImage` (the last image the caller or a
 * regenerate supplied). Only the crop rect, zoom and rotation stay live state.
 */
export function ImageCropper({
  image,
  aspect = 1,
  open,
  onCropComplete,
  error,
  busy = false,
  onCancel,
  minZoom = 1,
  maxZoom = 3,
  cropShape = 'rect',
  showGrid = true,
  frameShape = 'square',
  shapeOptions,
  onFrameShapeChange,
  minOutputWidth = 0,
  minOutputHeight = 0,
  outputWidth = 0,
  outputHeight = 0,
  maxOutputEdge = 0,
  maskBorderColor,
  maskBorderWidth,
  maskOutput = true,
  outputMimeType,
  outputQuality,
  onRegenerate,
  onRegenerated,
  regenerateOnMobile = false,
  kingdomOptions,
  kingdom,
  onKingdomChange,
  kingdomVariant = 'dropdown',
  guidance,
  container,
  labels,
  className,
}: ImageCropperProps) {
  const t = React.useMemo(() => ({ ...DEFAULT_LABELS, ...labels }), [labels])

  const [crop, setCrop] = React.useState<Point>({ x: 0, y: 0 })
  const [zoom, setZoom] = React.useState(1)
  const [rotation, setRotation] = React.useState(0)
  // The latest crop rect lives in a ref: react-easy-crop reports it on every drag/zoom frame, and a
  // state update per frame would re-render the whole dialog. `hasArea` is the one bit the UI needs —
  // Apply stays disabled until the current image has reported a rect.
  const areaRef = React.useRef<Area | null>(null)
  const [hasArea, setHasArea] = React.useState(false)
  // Bumped whenever a DIFFERENT picture goes in (a new `image`, a regenerate). It remounts
  // react-easy-crop, which drops the old picture's measurements: a stale area can no longer be
  // reported against the new one, and even a same-URL picture reports its area again on mount.
  const [mediaKey, setMediaKey] = React.useState(0)
  // `displayImage` is what the cropper shows (transforms baked in); `baseImage` is what Reset returns to.
  const [displayImage, setDisplayImage] = React.useState(image)
  const [baseImage, setBaseImage] = React.useState(image)
  const [isTransforming, setIsTransforming] = React.useState(false)
  const [isRegenerating, setIsRegenerating] = React.useState(false)
  // One alert line, and the latest message wins: the cropper's own errors and the caller's `error`.
  const [alert, setAlert] = React.useState<{ text: string; fromCaller: boolean } | null>(null)
  const showError = React.useCallback((text: string) => setAlert({ text, fromCaller: false }), [])
  React.useEffect(() => {
    if (error) setAlert({ text: error, fromCaller: true })
    else setAlert((current) => (current?.fromCaller ? null : current))
  }, [error])
  // One more mirror level per click, tracked per mode so each axis subdivides independently.
  const [fractalDepth, setFractalDepth] = React.useState<Record<FractalMode, number>>({
    vertical: 0,
    horizontal: 0,
    diagRight: 0,
    diagLeft: 0,
  })
  // Mirror over the whole image, or only within the crop rectangle.
  const [mirrorSpace, setMirrorSpace] = React.useState<'image' | 'viewport'>('image')

  // The shape the picker is on. Uncontrolled unless the caller passes onFrameShapeChange, mirroring
  // the kingdom picker — a caller that only wants to READ the choice still gets the callback.
  const [internalShape, setInternalShape] = React.useState<FrameShape>(frameShape)
  React.useEffect(() => { setInternalShape(frameShape) }, [frameShape])
  const activeShape = shapeOptions?.length ? internalShape : frameShape
  const handleShapeChange = React.useCallback(
    (next: FrameShape) => {
      setInternalShape(next)
      onFrameShapeChange?.(next)
    },
    [onFrameShapeChange],
  )

  // `aspect="source"` needs the picture's real proportions. They are read from react-easy-crop's own
  // load of the picture being shown, so a regenerated picture is measured too, and no second
  // (cross-origin) load can finish late or fail on its own.
  const [sourceAspect, setSourceAspect] = React.useState<number | null>(null)
  const onMediaLoaded = React.useCallback((size: { naturalWidth: number; naturalHeight: number }) => {
    if (size.naturalWidth > 0 && size.naturalHeight > 0) setSourceAspect(size.naturalWidth / size.naturalHeight)
  }, [])

  // A circle, diamond or hexagon is defined on a square; in a wide box it would come out stretched.
  const isMaskedShape = activeShape === 'circle' || activeShape === 'diamond' || activeShape === 'hexagon'
  const effectiveAspect = isMaskedShape
    ? 1
    : aspect === 'source'
      ? (sourceAspect ?? 1)
      : aspect
  // With aspect="source" the first area is reported at the fallback 1:1, before the ratio is known.
  const aspectSettled = isMaskedShape || aspect !== 'source' || sourceAspect !== null

  /** A different picture is going in: forget everything measured on the old one. */
  const startNewMedia = React.useCallback(() => {
    areaRef.current = null
    setHasArea(false)
    setSourceAspect(null)
    setMediaKey((k) => k + 1)
  }, [])

  // Uncontrolled kingdom fallback, so a caller can use the in-cropper picker without owning state.
  const [internalKingdom, setInternalKingdom] = React.useState<string>(() => kingdomOptions?.[0]?.value ?? '')
  const selectedKingdom = kingdom ?? internalKingdom
  const handleKingdomChange = React.useCallback(
    (next: string) => {
      if (kingdom === undefined) setInternalKingdom(next)
      onKingdomChange?.(next)
    },
    [kingdom, onKingdomChange],
  )
  // Seed the uncontrolled value once options arrive (or change) and nothing valid is selected.
  React.useEffect(() => {
    if (kingdom !== undefined || !kingdomOptions?.length) return
    setInternalKingdom((current) =>
      current && kingdomOptions.some((o) => o.value === current) ? current : kingdomOptions[0].value,
    )
  }, [kingdom, kingdomOptions])

  // A new source image resets the whole transform stack — a stale crop rect against a different
  // image is a mismatched export.
  // Skips the first run on purpose. State already starts from `image`, and react-easy-crop reports a
  // cached image's area from its own componentDidMount, which runs BEFORE this effect: resetting on
  // mount would wipe that area and leave Apply disabled for good.
  const lastImageRef = React.useRef(image)
  React.useEffect(() => {
    if (lastImageRef.current === image) return
    lastImageRef.current = image
    setDisplayImage(image)
    setBaseImage(image)
    setFractalDepth({ vertical: 0, horizontal: 0, diagRight: 0, diagLeft: 0 })
    setAlert(null)
    startNewMedia()
  }, [image, startNewMedia])

  // Reopening the dialog starts without last time's messages.
  React.useEffect(() => {
    if (open) setAlert(null)
  }, [open])

  const onCropChange = React.useCallback((location: Point) => setCrop(location), [])

  const onZoomChange = React.useCallback((zoomValue: number | number[]) => {
    setZoom(Array.isArray(zoomValue) ? zoomValue[0] : zoomValue)
  }, [])

  const onRotationChange = React.useCallback((rotationValue: number | number[]) => {
    setRotation(Array.isArray(rotationValue) ? rotationValue[0] : rotationValue)
  }, [])

  const onCropAreaChange = React.useCallback((_croppedArea: Area, areaPixels: Area) => {
    areaRef.current = areaPixels
    setHasArea(true)
  }, [])

  const createCroppedImage = React.useCallback(async () => {
    setAlert(null)
    try {
      // Never export without a rect: cropImage would hand back the source untouched (uncropped,
      // unmasked, possibly a remote URL rather than a data URL). Apply is disabled until one exists.
      if (!areaRef.current) throw new Error('no crop area yet')
      const cropped = await cropImage(displayImage, areaRef.current, {
        rotation,
        minWidth: minOutputWidth,
        minHeight: minOutputHeight,
        outputWidth,
        outputHeight,
        maxEdge: maxOutputEdge,
        // 'square' draws no mask, so turning masking off keeps the crop rectangular.
        frameShape: maskOutput ? activeShape : 'square',
        maskBorderColor,
        maskBorderWidth,
        mimeType: outputMimeType,
        quality: outputQuality,
      })
      onCropComplete(cropped)
    } catch {
      // A failed export leaves the dialog open with the crop intact — say so, so the user can retry
      // or cancel instead of facing a button that seems dead.
      showError(t.applyFailed)
    }
  }, [
    displayImage,
    rotation,
    minOutputWidth,
    minOutputHeight,
    outputWidth,
    outputHeight,
    maxOutputEdge,
    activeShape,
    maskOutput,
    maskBorderColor,
    maskBorderWidth,
    outputMimeType,
    outputQuality,
    onCropComplete,
    showError,
    t,
  ])

  /** Bake a transform into `displayImage`. Reports whether it landed, so a caller that also tracks
   *  state (the mirror depth) does not advance on a transform that had no effect. */
  const runTransform = React.useCallback(async (produce: () => Promise<string>) => {
    setIsTransforming(true)
    try {
      setDisplayImage(await produce())
      return true
    } catch {
      // Keep the current image; the control simply had no effect.
      return false
    } finally {
      setIsTransforming(false)
    }
  }, [])

  const handleFlipX = React.useCallback(
    () => runTransform(() => getFlippedImage(displayImage, true, false)),
    [displayImage, runTransform],
  )

  const handleFlipY = React.useCallback(
    () => runTransform(() => getFlippedImage(displayImage, false, true)),
    [displayImage, runTransform],
  )

  const applyFractal = React.useCallback(
    async (mode: FractalMode) => {
      const nextDepth = fractalDepth[mode] + 1
      const applied = await runTransform(() =>
        mirrorSpace === 'image' || !areaRef.current
          ? getFractalMirrorStepImage(displayImage, mode, nextDepth - 1)
          : getFractalMirrorStepImageInRect(displayImage, mode, nextDepth - 1, areaRef.current, rotation),
      )
      // Only a transform that actually landed subdivides further — otherwise a failed step would
      // skip a level and the next click would mirror at the wrong scale.
      if (applied) setFractalDepth((prev) => ({ ...prev, [mode]: nextDepth }))
    },
    [displayImage, fractalDepth, mirrorSpace, rotation, runTransform],
  )

  const resetTransforms = React.useCallback(() => {
    setRotation(0)
    setZoom(1)
    setCrop({ x: 0, y: 0 })
    // The crop area is NOT cleared: react-easy-crop only re-reports it when something actually moves,
    // so clearing it here left Apply with no area (an uncropped export) after a Reset that changed
    // nothing. onCropAreaChange below keeps it current as the reset takes effect.
    setFractalDepth({ vertical: 0, horizontal: 0, diagRight: 0, diagLeft: 0 })
  }, [])

  const resetAll = React.useCallback(() => {
    resetTransforms()
    setDisplayImage(baseImage)
  }, [baseImage, resetTransforms])

  // A regenerate belongs to the picture it was started on: closing the cropper, or the caller
  // handing it a new image, drops whatever that run brings back.
  const regenerateRun = React.useRef(0)
  React.useEffect(() => {
    regenerateRun.current++
    setIsRegenerating(false)
  }, [open, image])
  React.useEffect(
    () => () => {
      regenerateRun.current++
    },
    [],
  )

  const handleRegenerate = React.useCallback(async () => {
    if (!onRegenerate || isRegenerating) return
    const run = ++regenerateRun.current
    const current = () => run === regenerateRun.current
    setIsRegenerating(true)
    setAlert(null)
    try {
      const result = await onRegenerate({ kingdom: selectedKingdom || undefined })
      if (!current()) return
      const nextUrl =
        typeof result === 'string' ? result : result && typeof result === 'object' ? result.url : undefined

      if (!nextUrl || !nextUrl.trim()) {
        showError(t.regenerateEmpty)
        return
      }
      // Read remote URLs into a data URL up front: the export canvas must stay untainted.
      const dataUrl = await toDataUrlIfNeeded(nextUrl)
      try {
        await createImage(dataUrl)
      } catch {
        if (current()) showError(t.regenerateLoadFailed)
        return
      }
      if (!current()) return
      setBaseImage(dataUrl)
      setDisplayImage(dataUrl)
      resetTransforms()
      // A different picture, maybe different dimensions, maybe even the same URL as before.
      startNewMedia()
      if (result) onRegenerated?.(result)
    } catch {
      if (current()) showError(t.regenerateFailed)
    } finally {
      if (current()) setIsRegenerating(false)
    }
  }, [onRegenerate, onRegenerated, isRegenerating, selectedKingdom, resetTransforms, startNewMedia, showError, t])

  // Everything that changes the picture is off while a transform bakes or the caller is saving.
  const locked = busy || isTransforming

  const mediaProps = React.useMemo(() => ({ onError: () => showError(t.imageLoadFailed) }), [showError, t])

  const previewFrameClass = React.useMemo(() => {
    const base = 'absolute inset-0 border-2 border-white/50 pointer-events-none'
    if (activeShape === 'circle') return `${base} rounded-full`
    if (activeShape === 'diamond') return `${base} diamond-frame`
    if (activeShape === 'hexagon') return `${base} hexagon-frame`
    return `${base} rounded-lg`
  }, [activeShape])

  const cropAreaStyle = React.useMemo(() => {
    if (activeShape === 'hexagon') {
      return {
        clipPath: 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)',
        background: 'rgba(0, 0, 0, 0.2)',
        boxShadow: '0 0 0 2px rgba(255, 255, 255, 0.9)',
      }
    }
    if (activeShape === 'diamond') {
      return {
        clipPath: 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)',
        background: 'rgba(0, 0, 0, 0.2)',
        boxShadow: '0 0 0 2px rgba(255, 255, 255, 0.9)',
      }
    }
    return { border: '2px solid rgba(255,255,255,0.9)' }
  }, [activeShape])

  // The package's own hover test: it listens to the media query (so a pointer change re-renders)
  // and stays optimistically true until mounted (so server and first client render agree). What
  // matters for this control is hover capability, not "is it a phone" — a tablet with a mouse can
  // hover, and hiding a hover-tooltipped icon button there would be wrong.
  const canHover = useCanHover()
  const showRegenerate = Boolean(onRegenerate) && (regenerateOnMobile || canHover)
  const showKingdoms = showRegenerate && Boolean(kingdomOptions?.length)

  return (
    <Dialog open={open} onOpenChange={(next) => !next && !busy && onCancel()}>
      <DialogContent
        container={container}
        aria-describedby={undefined}
        className={cn(
          'w-[95vw] max-h-[90vh] max-w-[1600px] overflow-y-auto rounded-2xl sm:max-w-[1600px] md:w-[85vw] lg:w-[80vw] xl:w-[70vw]',
          className,
        )}
      >
        <DialogHeader>
          <DialogTitle className="w-full text-center">{t.title}</DialogTitle>
        </DialogHeader>

        {alert ? (
          <div role="alert" className="py-1 text-center text-xs text-destructive">
            {alert.text}
          </div>
        ) : null}

        <div
          aria-busy={busy || undefined}
          className={cn(
            'relative my-4 h-[50vh] w-full overflow-hidden rounded-xl bg-black sm:h-[60vh] lg:h-[65vh]',
            // No panning or zooming the picture while the caller saves it.
            busy && 'pointer-events-none opacity-80',
          )}
        >
          <Cropper
            key={mediaKey}
            image={displayImage}
            crop={crop}
            zoom={zoom}
            rotation={rotation}
            aspect={effectiveAspect}
            onCropChange={onCropChange}
            onCropComplete={onCropAreaChange}
            onCropAreaChange={onCropAreaChange}
            onMediaLoaded={onMediaLoaded}
            // react-easy-crop has no error callback of its own. Without this a picture that never
            // loads leaves Apply disabled with no explanation.
            mediaProps={mediaProps}
            onZoomChange={onZoomChange}
            onRotationChange={onRotationChange}
            cropShape={activeShape === 'circle' ? 'round' : cropShape}
            showGrid={showGrid}
            minZoom={minZoom}
            maxZoom={maxZoom}
            // Keep the library's own styles: they carry the touch-action rules the pinch/pan gestures need.
            disableAutomaticStylesInjection={false}
            style={{
              containerStyle: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
              cropAreaStyle,
              // react-easy-crop owns the media transform; anything here fights its zoom/rotation.
              mediaStyle: { transform: 'none' },
            }}
            restrictPosition
            zoomWithScroll
          />
          {activeShape !== 'square' && activeShape !== 'rectangle' ? (
            <div className={previewFrameClass} />
          ) : null}
        </div>

        <TooltipProvider>
          <div className="flex flex-col gap-2 py-2 sm:gap-3 sm:py-4">
            {/* Transform actions, one row. */}
            <FourCornerCard className="p-3" cornerColors={['var(--color-border-2)']}>
              <div className="flex flex-wrap items-center gap-2">
                <span className="select-none pl-1 pr-0.5 text-[11px] font-medium">{t.flipLabel}</span>
                <IconAction label={t.flipHorizontal} onClick={handleFlipX} disabled={locked} container={container}>
                  <FlipHorizontal className="h-4 w-4" />
                </IconAction>
                <IconAction label={t.flipVertical} onClick={handleFlipY} disabled={locked} container={container}>
                  <FlipVertical className="h-4 w-4" />
                </IconAction>

                {shapeOptions?.length ? (
                  <>
                    <span className="select-none pl-2 pr-0.5 text-[11px] font-medium">{t.shapeLabel}</span>
                    {shapeOptions.map((shape) => {
                      const { Icon, label } = SHAPE_META(t)[shape]
                      return (
                        <IconAction
                          key={shape}
                          label={label}
                          onClick={() => handleShapeChange(shape)}
                          pressed={activeShape === shape}
                          disabled={locked}
                          container={container}
                        >
                          <Icon className="h-4 w-4" />
                        </IconAction>
                      )
                    })}
                  </>
                ) : null}

                <span className="select-none pl-2 pr-0.5 text-[11px] font-medium">{t.mirrorLabel}</span>
                <IconAction
                  label={mirrorSpace === 'image' ? t.mirrorModeImage : t.mirrorModeViewport}
                  ariaLabel={t.toggleMirrorSpace}
                  onClick={() => setMirrorSpace((s) => (s === 'image' ? 'viewport' : 'image'))}
                  disabled={locked}
                  container={container}
                >
                  {mirrorSpace === 'image' ? <ImageIcon className="h-4 w-4" /> : <CropIcon className="h-4 w-4" />}
                </IconAction>
                <IconAction label={t.mirrorVert} onClick={() => applyFractal('vertical')} disabled={locked} container={container}>
                  <ArrowUpDown className="h-4 w-4" />
                </IconAction>
                <IconAction label={t.mirrorHoriz} onClick={() => applyFractal('horizontal')} disabled={locked} container={container}>
                  <ArrowLeftRight className="h-4 w-4" />
                </IconAction>
                <IconAction label={t.mirrorDiagRight} onClick={() => applyFractal('diagRight')} disabled={locked} container={container}>
                  <ArrowUpRight className="h-4 w-4" />
                </IconAction>
                <IconAction label={t.mirrorDiagLeft} onClick={() => applyFractal('diagLeft')} disabled={locked} container={container}>
                  <ArrowUpLeft className="h-4 w-4" />
                </IconAction>

                <div className="ml-auto flex items-center gap-2">
                  {showKingdoms ? (
                    <KingdomSelector
                      options={kingdomOptions!}
                      value={selectedKingdom}
                      onValueChange={handleKingdomChange}
                      variant={kingdomVariant}
                      size="sm"
                      disabled={isRegenerating || busy}
                      container={container}
                      aria-label={t.sourceLabel}
                      className={kingdomVariant === 'dropdown' ? 'w-[150px] sm:w-[180px]' : undefined}
                    />
                  ) : null}
                  {showRegenerate ? (
                    <IconAction
                      label={t.regenerate}
                      onClick={handleRegenerate}
                      disabled={locked || isRegenerating}
                      container={container}
                    >
                      {isRegenerating ? (
                        <Square className="h-4 w-4 animate-spin text-destructive" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                    </IconAction>
                  ) : null}
                  {guidance}
                  <IconAction label={t.reset} onClick={resetAll} disabled={locked} container={container}>
                    <RotateCcw className="h-4 w-4" />
                  </IconAction>
                </div>
              </div>
            </FourCornerCard>

            {/* Zoom and rotate, side by side. */}
            <FourCornerCard className="p-3" cornerColors={['var(--color-border-2)']}>
              <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
                <SliderRow
                  icon={<ZoomIn className="h-4 w-4 opacity-80" />}
                  label={t.zoom}
                  value={zoom}
                  min={minZoom}
                  max={maxZoom}
                  step={0.1}
                  precision={1}
                  defaultValue={1}
                  format={(x) => `${x.toFixed(1)}x`}
                  onValueChange={onZoomChange}
                  disabled={locked}
                />
                <SliderRow
                  icon={<RotateCw className="h-4 w-4 opacity-80" />}
                  label={t.rotate}
                  value={rotation}
                  min={-180}
                  max={180}
                  step={1}
                  precision={0}
                  defaultValue={0}
                  format={(x) => `${Math.round(x)}°`}
                  onValueChange={onRotationChange}
                  disabled={locked}
                />
              </div>
            </FourCornerCard>
          </div>
        </TooltipProvider>

        <DialogFooter className="grid grid-cols-2 gap-3 pt-2">
          <Button variant="outline" onClick={onCancel} disabled={busy} className="rounded-xl">
            {t.cancel}
          </Button>
          <Button onClick={createCroppedImage} disabled={!hasArea || !aspectSettled || locked || isRegenerating} className="rounded-xl">
            {t.apply}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Icon + label for each shape the picker can offer. */
const SHAPE_META = (t: ImageCropperLabels): Record<FrameShape, { Icon: React.ComponentType<{ className?: string }>; label: string }> => ({
  square: { Icon: Square, label: t.shapeSquare },
  rectangle: { Icon: RectangleHorizontal, label: t.shapeRectangle },
  circle: { Icon: CircleIcon, label: t.shapeCircle },
  diamond: { Icon: DiamondIcon, label: t.shapeDiamond },
  hexagon: { Icon: HexagonIcon, label: t.shapeHexagon },
})

function IconAction({
  label,
  ariaLabel,
  onClick,
  disabled,
  pressed,
  container,
  children,
}: {
  label: string
  ariaLabel?: string
  onClick: () => void
  disabled?: boolean
  /** Renders as a toggle: aria-pressed plus a dimmed look while unselected. */
  pressed?: boolean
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
          className={cn('h-8 w-8 rounded-full', pressed === false && 'text-muted-foreground')}
          aria-label={ariaLabel ?? label}
          aria-pressed={pressed}
          disabled={disabled}
          onClick={onClick}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent container={container}>{label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * Icon + name on the left, and the package's `ValueSlider` on the right — the slider paired with an
 * editable value box, the same cluster the studio's inspector rows use for every parameter. The box
 * replaces the old read-only readout, so the number can be typed (or double-clicked to reset) rather
 * than only dragged.
 */
function SliderRow({
  icon,
  label,
  value,
  min,
  max,
  step,
  precision,
  defaultValue,
  format,
  onValueChange,
  disabled,
}: {
  icon: React.ReactNode
  label: string
  value: number
  min: number
  max: number
  step: number
  precision: number
  defaultValue: number
  format: (x: number) => string
  onValueChange: (value: number) => void
  disabled?: boolean
}) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="flex shrink-0 items-center gap-2">
        {icon}
        <span className="text-xs font-medium">{label}</span>
      </div>
      <div className="min-w-0 flex-1">
        <ValueSlider
          label={label}
          value={value}
          min={min}
          max={max}
          step={step}
          precision={precision}
          defaultValue={defaultValue}
          format={format}
          onValueChange={onValueChange}
          disabled={disabled}
        />
      </div>
    </div>
  )
}
