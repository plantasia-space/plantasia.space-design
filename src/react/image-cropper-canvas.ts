/**
 * Pure canvas work behind `ImageCropper` — no React, no `react-easy-crop`.
 *
 * Split out so a caller that only needs to turn a crop rect into an image (a headless re-crop, a
 * capture pipeline, a test) can import these without pulling the dialog or the crop-gesture library
 * into its bundle.
 *
 * Every function here runs in the browser: it uses `document.createElement('canvas')` and `Image`.
 */

export interface Point {
  x: number
  y: number
}

/** A crop rectangle in the SOURCE image's pixel space, as `react-easy-crop` reports it. */
export interface Area {
  x: number
  y: number
  width: number
  height: number
}

export type FrameShape = 'square' | 'rectangle' | 'circle' | 'diamond' | 'hexagon'

export type FractalMode = 'vertical' | 'horizontal' | 'diagRight' | 'diagLeft'

/** Load a URL (or data URL) into an `HTMLImageElement`. `crossOrigin` is set so a remote image can
 *  be drawn to a canvas we then read back — without it `toDataURL` throws on a tainted canvas. */
export const createImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image()
    image.addEventListener('load', () => resolve(image))
    image.addEventListener('error', (error) => reject(error))
    image.setAttribute('crossOrigin', 'anonymous')
    image.src = url
  })

export function getRadianAngle(degreeValue: number): number {
  return (degreeValue * Math.PI) / 180
}

/** The bounding box a w×h rectangle occupies once rotated. */
export function rotateSize(width: number, height: number, rotation: number) {
  const rotRad = getRadianAngle(rotation)
  return {
    width: Math.abs(Math.cos(rotRad) * width) + Math.abs(Math.sin(rotRad) * height),
    height: Math.abs(Math.sin(rotRad) * width) + Math.abs(Math.cos(rotRad) * height),
  }
}

export interface CropImageOptions {
  rotation?: number
  /** Floor for the output, upscaling if the picked region is smaller. Ignored when the exact
   *  `outputWidth`/`outputHeight` pair is given. */
  minWidth?: number
  minHeight?: number
  /**
   * Exact output size. When BOTH are given the result is resampled to precisely these pixels —
   * which is how a caller guarantees the saved image matches a required format (a clip poster that
   * must match its video's dimensions). Give the cropper the matching `aspect` and this only
   * resamples; a mismatched aspect would squash the image.
   */
  outputWidth?: number
  outputHeight?: number
  /** Scale the result down (never up) so its longest edge is at most this. Ignored with an exact
   *  `outputWidth`/`outputHeight` pair. */
  maxEdge?: number
  frameShape?: FrameShape
  /**
   * Stroke the masked edge of a circle/diamond/hexagon, e.g. `'rgba(255,255,255,0.9)'`. Off by
   * default: the border is baked into the exported pixels, so it is permanent and wrong anywhere
   * the image is not meant to carry a frame. Only set it where that outline IS the design.
   */
  maskBorderColor?: string
  /** Width of `maskBorderColor`, in output pixels. */
  maskBorderWidth?: number
  /** Encoded output type. PNG keeps the alpha a diamond/hexagon mask cuts. */
  mimeType?: string
  quality?: number
}

/**
 * Rotate → crop → size → (optionally) mask, and encode the result as a data URL.
 * Returns `imageSrc` untouched when there is no crop rect or no 2D context.
 */
export async function cropImage(imageSrc: string, pixelCrop: Area | null, options: CropImageOptions = {}): Promise<string> {
  if (!pixelCrop) return imageSrc

  const {
    rotation = 0,
    minWidth = 0,
    minHeight = 0,
    outputWidth = 0,
    outputHeight = 0,
    maxEdge = 0,
    frameShape = 'square',
    maskBorderColor,
    maskBorderWidth = 4,
    mimeType = 'image/png',
    quality,
  } = options

  const image = await createImage(imageSrc)

  const rotRad = getRadianAngle(rotation)
  const { width: bBoxWidth, height: bBoxHeight } = rotateSize(image.width, image.height, rotation)

  // 1) Draw the rotated image onto a temp canvas sized to fit the rotation bounding box.
  const tempCanvas = document.createElement('canvas')
  const tCtx = tempCanvas.getContext('2d')
  if (!tCtx) return imageSrc

  tempCanvas.width = Math.round(bBoxWidth)
  tempCanvas.height = Math.round(bBoxHeight)

  // Move the origin to the centre so the rotation pivots on the image centre.
  tCtx.translate(tempCanvas.width / 2, tempCanvas.height / 2)
  tCtx.rotate(rotRad)
  tCtx.drawImage(image, -image.width / 2, -image.height / 2)

  // 2) Crop the exact pixel region from the temp canvas into the output canvas.
  const cropCanvas = document.createElement('canvas')
  const cropCtx = cropCanvas.getContext('2d')
  if (!cropCtx) return imageSrc

  const sx = Math.round(pixelCrop.x)
  const sy = Math.round(pixelCrop.y)
  const sw = Math.round(pixelCrop.width)
  const sh = Math.round(pixelCrop.height)

  // 3) Decide the output size first, then draw once at that size. An exact pair wins outright;
  //    otherwise upscale to clear the minimums, or else scale down to the cap. The minimum wins over
  //    the cap: a guideline floor is a requirement, the cap is a convenience.
  let tw = sw
  let th = sh
  if (outputWidth > 0 && outputHeight > 0) {
    tw = outputWidth
    th = outputHeight
  } else if ((minWidth && sw < minWidth) || (minHeight && sh < minHeight)) {
    const scale = Math.max(minWidth ? minWidth / sw : 1, minHeight ? minHeight / sh : 1)
    tw = Math.ceil(sw * scale)
    th = Math.ceil(sh * scale)
  } else if (maxEdge > 0 && Math.max(sw, sh) > maxEdge) {
    const scale = maxEdge / Math.max(sw, sh)
    tw = Math.max(1, Math.round(sw * scale))
    th = Math.max(1, Math.round(sh * scale))
  }

  cropCanvas.width = tw
  cropCanvas.height = th

  cropCtx.imageSmoothingQuality = 'high'
  cropCtx.drawImage(tempCanvas, sx, sy, sw, sh, 0, 0, tw, th)

  let outCanvas = cropCanvas

  if (frameShape === 'circle' || frameShape === 'hexagon' || frameShape === 'diamond') {
    const maskedCanvas = document.createElement('canvas')
    maskedCanvas.width = outCanvas.width
    maskedCanvas.height = outCanvas.height
    const mctx = maskedCanvas.getContext('2d')
    if (mctx) {
      const w = maskedCanvas.width
      const h = maskedCanvas.height
      mctx.clearRect(0, 0, w, h)
      const drawPolygon = (points: Array<[number, number]>) => {
        mctx.beginPath()
        const [firstX, firstY] = points[0]
        mctx.moveTo(firstX * w, firstY * h)
        for (let i = 1; i < points.length; i++) {
          const [px, py] = points[i]
          mctx.lineTo(px * w, py * h)
        }
        mctx.closePath()
      }

      if (frameShape === 'circle') {
        // An ellipse inscribed in the output box: on a square crop that is a circle, and on a
        // non-square one it still fills the frame rather than leaving the corners guessing.
        mctx.beginPath()
        mctx.ellipse(w / 2, h / 2, w / 2, h / 2, 0, 0, Math.PI * 2)
        mctx.closePath()
      } else if (frameShape === 'hexagon') {
        drawPolygon([
          [0.5, 0],
          [0.93, 0.25],
          [0.93, 0.75],
          [0.5, 1],
          [0.07, 0.75],
          [0.07, 0.25],
        ])
      } else {
        drawPolygon([
          [0.5, 0],
          [1, 0.5],
          [0.5, 1],
          [0, 0.5],
        ])
      }

      mctx.save()
      mctx.clip()
      mctx.drawImage(outCanvas, 0, 0)
      mctx.restore()

      if (maskBorderColor) {
        mctx.lineWidth = maskBorderWidth
        mctx.strokeStyle = maskBorderColor
        mctx.stroke()
      }

      outCanvas = maskedCanvas
    }
  }

  return quality === undefined
    ? outCanvas.toDataURL(mimeType)
    : outCanvas.toDataURL(mimeType, quality)
}

/** Mirror the whole image about its centre on either axis. */
export async function getFlippedImage(imageSrc: string, flipX: boolean, flipY: boolean): Promise<string> {
  if (!flipX && !flipY) return imageSrc
  const image = await createImage(imageSrc)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return imageSrc

  canvas.width = image.width
  canvas.height = image.height

  ctx.save()
  ctx.translate(flipX ? canvas.width : 0, flipY ? canvas.height : 0)
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1)
  ctx.drawImage(image, 0, 0)
  ctx.restore()

  return canvas.toDataURL('image/png')
}

/**
 * One kaleidoscope step on a canvas: split into 2^(level+1) bands along `axis` and mirror every
 * other band back over its neighbour. Applying it repeatedly with a rising level is what makes the
 * pattern fractal — each pass subdivides what the last one produced.
 */
export function fractalMirrorStepOnCanvas(
  source: HTMLCanvasElement,
  axis: 'vertical' | 'horizontal',
  levelIndex: number,
): HTMLCanvasElement {
  const dest = document.createElement('canvas')
  dest.width = source.width
  dest.height = source.height
  const ctx = dest.getContext('2d')!

  // Start from the previous result as the background.
  ctx.drawImage(source, 0, 0)

  const segCount = Math.pow(2, levelIndex + 1)
  if (axis === 'vertical') {
    const segW = source.width / segCount
    for (let s = 1; s < segCount; s += 2) {
      const srcX = (s - 1) * segW
      const destX = s * segW
      ctx.save()
      ctx.translate(destX + segW, 0)
      ctx.scale(-1, 1)
      ctx.drawImage(source, srcX, 0, segW, source.height, 0, 0, segW, source.height)
      ctx.restore()
    }
  } else {
    const segH = source.height / segCount
    for (let s = 1; s < segCount; s += 2) {
      const srcY = (s - 1) * segH
      const destY = s * segH
      ctx.save()
      ctx.translate(0, destY + segH)
      ctx.scale(1, -1)
      ctx.drawImage(source, 0, srcY, source.width, segH, 0, 0, source.width, segH)
      ctx.restore()
    }
  }

  return dest
}

/** One fractal step over the WHOLE image. Diagonal modes rotate 45°, mirror, and rotate back. */
export async function getFractalMirrorStepImage(
  imageSrc: string,
  mode: FractalMode,
  levelIndex: number,
): Promise<string> {
  const img = await createImage(imageSrc)

  const base = document.createElement('canvas')
  base.width = img.width
  base.height = img.height
  const bctx = base.getContext('2d')
  if (!bctx) return imageSrc
  bctx.drawImage(img, 0, 0)

  if (mode === 'vertical' || mode === 'horizontal') {
    const out = fractalMirrorStepOnCanvas(base, mode, levelIndex)
    return out.toDataURL('image/png')
  }

  const angleDeg = mode === 'diagRight' ? 45 : -45
  const { width: rw, height: rh } = rotateSize(base.width, base.height, angleDeg)
  const rotCanvas = document.createElement('canvas')
  rotCanvas.width = Math.ceil(rw)
  rotCanvas.height = Math.ceil(rh)
  const rctx = rotCanvas.getContext('2d')
  if (!rctx) return imageSrc

  rctx.translate(rotCanvas.width / 2, rotCanvas.height / 2)
  rctx.rotate((angleDeg * Math.PI) / 180)
  rctx.drawImage(base, -base.width / 2, -base.height / 2)

  const processed = fractalMirrorStepOnCanvas(rotCanvas, 'vertical', levelIndex)

  const out = document.createElement('canvas')
  out.width = base.width
  out.height = base.height
  const octx = out.getContext('2d')
  if (!octx) return imageSrc
  octx.translate(out.width / 2, out.height / 2)
  octx.rotate((-angleDeg * Math.PI) / 180)
  octx.drawImage(processed, -processed.width / 2, -processed.height / 2)

  return out.toDataURL('image/png')
}

/** The same fractal step confined to the crop rectangle, so the pattern lands where the user is
 *  looking instead of across the whole source. */
export async function getFractalMirrorStepImageInRect(
  imageSrc: string,
  mode: FractalMode,
  levelIndex: number,
  rect: Area | null,
  rotationDeg: number = 0,
): Promise<string> {
  if (!rect) return imageSrc
  const img = await createImage(imageSrc)

  const rx = Math.round(rect.x)
  const ry = Math.round(rect.y)
  const rw = Math.round(rect.width)
  const rh = Math.round(rect.height)

  const needsRotate = ((rotationDeg % 360) + 360) % 360 !== 0

  const processRegion = (region: HTMLCanvasElement): HTMLCanvasElement | null => {
    if (mode === 'vertical' || mode === 'horizontal') {
      return fractalMirrorStepOnCanvas(region, mode, levelIndex)
    }
    const angleDeg = mode === 'diagRight' ? 45 : -45
    const { width: rw2, height: rh2 } = rotateSize(region.width, region.height, angleDeg)
    const rotR = document.createElement('canvas')
    rotR.width = Math.ceil(rw2)
    rotR.height = Math.ceil(rh2)
    const rrctx = rotR.getContext('2d')
    if (!rrctx) return null
    rrctx.translate(rotR.width / 2, rotR.height / 2)
    rrctx.rotate((angleDeg * Math.PI) / 180)
    rrctx.drawImage(region, -region.width / 2, -region.height / 2)
    const step = fractalMirrorStepOnCanvas(rotR, 'vertical', levelIndex)
    const outBack = document.createElement('canvas')
    outBack.width = region.width
    outBack.height = region.height
    const ob = outBack.getContext('2d')
    if (!ob) return null
    ob.translate(outBack.width / 2, outBack.height / 2)
    ob.rotate((-angleDeg * Math.PI) / 180)
    ob.drawImage(step, -step.width / 2, -step.height / 2)
    return outBack
  }

  if (needsRotate) {
    // Rotate the whole image into viewport space first, so the rect (which the cropper reports in
    // that space) lines up with axis-aligned pixels.
    const { width: rwc, height: rhc } = rotateSize(img.width, img.height, rotationDeg)
    const rotCanvas = document.createElement('canvas')
    rotCanvas.width = Math.ceil(rwc)
    rotCanvas.height = Math.ceil(rhc)
    const rctxFull = rotCanvas.getContext('2d')
    if (!rctxFull) return imageSrc
    rctxFull.translate(rotCanvas.width / 2, rotCanvas.height / 2)
    rctxFull.rotate((rotationDeg * Math.PI) / 180)
    rctxFull.drawImage(img, -img.width / 2, -img.height / 2)

    // Map the original rect's corners into rotated-canvas coordinates and take their bounding box.
    const ang = (rotationDeg * Math.PI) / 180
    const cosA = Math.cos(ang)
    const sinA = Math.sin(ang)
    const ox = img.width / 2
    const oy = img.height / 2
    const mapPt = (px: number, py: number) => {
      const cx = px - ox
      const cy = py - oy
      const rxp = cx * cosA - cy * sinA
      const ryp = cx * sinA + cy * cosA
      return { x: rxp + rotCanvas.width / 2, y: ryp + rotCanvas.height / 2 }
    }
    const p1 = mapPt(rx, ry)
    const p2 = mapPt(rx + rw, ry)
    const p3 = mapPt(rx + rw, ry + rh)
    const p4 = mapPt(rx, ry + rh)
    const minX = Math.floor(Math.min(p1.x, p2.x, p3.x, p4.x))
    const minY = Math.floor(Math.min(p1.y, p2.y, p3.y, p4.y))
    const maxX = Math.ceil(Math.max(p1.x, p2.x, p3.x, p4.x))
    const maxY = Math.ceil(Math.max(p1.y, p2.y, p3.y, p4.y))
    const vx = Math.max(0, minX)
    const vy = Math.max(0, minY)
    const vw = Math.max(0, Math.min(rotCanvas.width - vx, maxX - vx))
    const vh = Math.max(0, Math.min(rotCanvas.height - vy, maxY - vy))

    const region = document.createElement('canvas')
    region.width = vw
    region.height = vh
    const rctx = region.getContext('2d')
    if (!rctx) return imageSrc
    rctx.drawImage(rotCanvas, vx, vy, vw, vh, 0, 0, vw, vh)

    const processed = processRegion(region)
    if (!processed) return imageSrc

    // Composite back into the rotated full image, then rotate the whole thing back.
    rctxFull.setTransform(1, 0, 0, 1, 0, 0)
    rctxFull.drawImage(processed, 0, 0, region.width, region.height, vx, vy, region.width, region.height)

    const out = document.createElement('canvas')
    out.width = img.width
    out.height = img.height
    const octx = out.getContext('2d')
    if (!octx) return imageSrc
    octx.translate(out.width / 2, out.height / 2)
    octx.rotate((-rotationDeg * Math.PI) / 180)
    octx.drawImage(rotCanvas, -rotCanvas.width / 2, -rotCanvas.height / 2)
    return out.toDataURL('image/png')
  }

  // No rotation: operate directly in image space within the rect.
  const base = document.createElement('canvas')
  base.width = img.width
  base.height = img.height
  const bctx = base.getContext('2d')
  if (!bctx) return imageSrc
  bctx.drawImage(img, 0, 0)

  const region = document.createElement('canvas')
  region.width = rw
  region.height = rh
  const rctx = region.getContext('2d')
  if (!rctx) return imageSrc
  rctx.drawImage(base, rx, ry, rw, rh, 0, 0, rw, rh)

  const processed = processRegion(region)
  if (!processed) return imageSrc

  bctx.drawImage(processed, 0, 0, rw, rh, rx, ry, rw, rh)
  return base.toDataURL('image/png')
}

/**
 * Read a URL into a data URL so the canvas it is drawn on stays untainted.
 * Returns the input unchanged when it already is one, or when the fetch fails.
 */
export async function toDataUrlIfNeeded(src: string): Promise<string> {
  if (!src) return ''
  if (src.startsWith('data:')) return src
  try {
    const resp = await fetch(src, { credentials: 'omit', cache: 'no-store' })
    const blob = await resp.blob()
    const reader = new FileReader()
    return await new Promise<string>((resolve, reject) => {
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = reject
      reader.readAsDataURL(blob)
    })
  } catch {
    return src
  }
}

/** Turn a data URL into a `File`, for callers that upload rather than render the crop. */
export async function dataUrlToFile(dataUrl: string, fileName: string, type?: string): Promise<File> {
  const resp = await fetch(dataUrl)
  const blob = await resp.blob()
  return new File([blob], fileName, { type: type || blob.type || 'image/png' })
}
