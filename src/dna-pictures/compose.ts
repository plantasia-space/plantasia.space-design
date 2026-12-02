// A section's figure as a picture file, with or without its QR in a footer.
//
// The released layout is fixed: a 1024 × 1468 picture whose top box holds the figure and
// whose footer holds the QR, centred. A world released before the figure and its QR were saved
// apart carries exactly that picture. The figure alone is the same picture without the footer
// (1024 × 1222), so the figure sits on the same pixels in both, and a reader that crops the top
// square shows the two the same way.

export type SectionPictureLayout = {
  /** Picture width in px. */
  width: number;
  /** Height of the picture WITH its QR footer. The figure alone drops the footer. */
  height: number;
  /** Padding around the figure box, px. */
  padding: number;
  /** QR side as a share of the width. */
  qrSizeRatio: number;
  /** `transparent` or any canvas fill. */
  background: string;
  /** Hairline around the picture; null for none. */
  frame: { radius: number; stroke: string; lineWidth: number } | null;
};

export const SECTION_PICTURE_LAYOUT: Readonly<SectionPictureLayout> = Object.freeze({
  width: 1024,
  height: 1468,
  padding: Math.round(1024 * 0.04),
  qrSizeRatio: 0.2,
  background: 'transparent',
  frame: Object.freeze({ radius: 16, stroke: 'rgba(0,0,0,0.12)', lineWidth: 2 }),
});

type Box = { width: number; height: number; pad: number; contentW: number; contentH: number; footerH: number; qrSize: number };

function layoutBox(layout: SectionPictureLayout, withFooter: boolean): Box {
  const width = Math.max(256, layout.width);
  const pad = Math.max(0, layout.padding);
  const qrRatio = Math.max(0.08, Math.min(0.35, layout.qrSizeRatio));
  const qrSize = Math.round(width * qrRatio);
  const footerH = Math.max(qrSize + pad, Math.round(width * 0.12));
  const fullHeight = Math.max(pad * 2 + footerH + 64, layout.height);
  const contentH = Math.max(1, fullHeight - pad * 2 - footerH);
  return {
    width,
    height: withFooter ? fullHeight : fullHeight - footerH,
    pad,
    contentW: width - pad * 2,
    contentH,
    footerH: withFooter ? footerH : 0,
    qrSize,
  };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function sourceSize(source: HTMLCanvasElement | HTMLImageElement): { w: number; h: number } {
  const w = source instanceof HTMLImageElement ? source.naturalWidth : source.width;
  const h = source instanceof HTMLImageElement ? source.naturalHeight : source.height;
  return { w: Math.max(1, w), h: Math.max(1, h) };
}

/**
 * Draw a section picture. `qr` given → the released layout with the QR in its footer;
 * omitted → the figure alone. `figure` is the live figure canvas, or an image of it.
 */
export function composeSectionPicture(
  figure: HTMLCanvasElement | HTMLImageElement,
  qr?: HTMLCanvasElement | HTMLImageElement | null,
  layout: Partial<SectionPictureLayout> = {},
): HTMLCanvasElement {
  const opts: SectionPictureLayout = { ...SECTION_PICTURE_LAYOUT, ...layout };
  const box = layoutBox(opts, Boolean(qr));

  const out = document.createElement('canvas');
  out.width = box.width;
  out.height = box.height;
  const ctx = out.getContext('2d');
  if (!ctx) throw new Error('2d context unavailable');

  if (opts.background !== 'transparent') {
    ctx.fillStyle = opts.background;
    ctx.fillRect(0, 0, box.width, box.height);
  }

  // Fit the figure inside its box, centred.
  const { w: sw, h: sh } = sourceSize(figure);
  const scale = Math.min(box.contentW / sw, box.contentH / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  const dx = box.pad + Math.floor((box.contentW - dw) / 2);
  const dy = box.pad + Math.floor((box.contentH - dh) / 2);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(figure, dx, dy, dw, dh);

  if (opts.frame) {
    const lw = Math.max(1, opts.frame.lineWidth);
    ctx.save();
    ctx.strokeStyle = opts.frame.stroke;
    ctx.lineWidth = lw;
    roundRect(ctx, lw / 2, lw / 2, box.width - lw, box.height - lw, Math.max(0, opts.frame.radius));
    ctx.stroke();
    ctx.restore();
  }

  if (qr) {
    const x = Math.round((box.width - box.qrSize) / 2);
    const y = box.pad + box.contentH + Math.max(0, (box.footerH - box.qrSize) / 2);
    ctx.drawImage(qr, x, y, box.qrSize, box.qrSize);
  }

  return out;
}

/** A canvas as a PNG Blob, ready to upload. */
export function canvasToPngBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('canvas.toBlob returned null'))), 'image/png');
  });
}
