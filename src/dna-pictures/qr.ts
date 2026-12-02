/// <reference path="./qr-code-styling.d.ts" />
// A section's QR: dots in the world's element colour, the Plantasia Space mark in the middle.
//
// `qr-code-styling` is loaded on first use only, so an app pays for it at the moment it saves a
// world's pictures, never on a page that just shows them.

import { tintedLogoSvg } from './logo';

type QrStylingOptions = {
  width: number;
  height: number;
  type: 'canvas';
  data: string;
  margin: number;
  qrOptions: { errorCorrectionLevel: 'L' | 'M' | 'Q' | 'H' };
  backgroundOptions: { color: string };
  dotsOptions: { type: string; color: string };
  cornersSquareOptions: { color: string };
  cornersDotOptions: { color: string };
  image?: string;
  imageOptions?: { crossOrigin?: string; hideBackgroundDots?: boolean; imageSize?: number; margin?: number };
};
type QrStylingInstance = { getRawData: (type: string) => Promise<Blob | null> };
type QrStylingCtor = new (options: QrStylingOptions) => QrStylingInstance;

// Kept across hot reloads: a QR is deterministic for its url, colour and size.
type QrCacheHost = typeof globalThis & { __psSectionQrCache?: Map<string, Promise<Blob>> };
const cacheHost = globalThis as QrCacheHost;
const qrCache: Map<string, Promise<Blob>> = cacheHost.__psSectionQrCache ?? (cacheHost.__psSectionQrCache = new Map());

function svgToDataUrl(svg: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

// The mark as a PNG: qr-code-styling paints its centre image onto a canvas, and an SVG drawn
// there can come out blank in some browsers, so it gets a raster.
const logoCache = new Map<string, Promise<string | undefined>>();

function logoPng(colorHex: string, size: number): Promise<string | undefined> {
  const key = `${colorHex}|${size}`;
  let pending = logoCache.get(key);
  if (!pending) {
    pending = drawLogoPng(colorHex, size);
    logoCache.set(key, pending);
    // A failed draw must not stay cached, or every later QR in this colour loses its mark.
    void pending.then((png) => {
      if (!png) logoCache.delete(key);
    });
  }
  return pending;
}

async function drawLogoPng(colorHex: string, size: number): Promise<string | undefined> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const im = new Image();
      im.onload = () => resolve(im);
      im.onerror = reject;
      im.src = svgToDataUrl(tintedLogoSvg(colorHex));
    });
    const dim = Math.max(64, Math.min(2048, size));
    const canvas = document.createElement('canvas');
    canvas.width = dim;
    canvas.height = dim;
    const ctx = canvas.getContext('2d');
    if (!ctx) return undefined;
    const scale = Math.min(dim / img.width, dim / img.height);
    const w = Math.round(img.width * scale);
    const h = Math.round(img.height * scale);
    ctx.drawImage(img, Math.floor((dim - w) / 2), Math.floor((dim - h) / 2), w, h);
    return canvas.toDataURL('image/png');
  } catch {
    return undefined;
  }
}

async function drawQr(url: string, colorHex: string, size: number): Promise<Blob> {
  const { default: QRCodeStyling } = (await import('qr-code-styling')) as unknown as { default: QrStylingCtor };
  const qr = new QRCodeStyling({
    width: size,
    height: size,
    type: 'canvas',
    data: url,
    margin: 0,
    qrOptions: { errorCorrectionLevel: 'H' },
    backgroundOptions: { color: 'transparent' },
    dotsOptions: { type: 'dots', color: colorHex },
    cornersSquareOptions: { color: colorHex },
    cornersDotOptions: { color: colorHex },
    image: await logoPng(colorHex, Math.round(size * 0.6)),
    imageOptions: { crossOrigin: 'anonymous', hideBackgroundDots: true, imageSize: 0.42, margin: 0 },
  });
  const blob = await qr.getRawData('png');
  if (!blob) throw new Error('QR render returned nothing');
  return blob;
}

/**
 * A section's QR as a transparent square PNG linking to `url`. Same url, colour and size →
 * the same picture, drawn once per page.
 */
export function renderSectionQr(url: string, colorHex: string, size = 512): Promise<Blob> {
  const side = Math.max(128, Math.min(1024, Math.round(size)));
  const key = `${url}|${colorHex}|${side}`;
  let pending = qrCache.get(key);
  if (!pending) {
    pending = drawQr(url, colorHex, side);
    qrCache.set(key, pending);
    // A failed draw must not stay cached: the next save tries again.
    pending.catch(() => qrCache.delete(key));
  }
  return pending;
}
