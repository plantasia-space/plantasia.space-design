// Pure SVG string transforms used by <Icon> when inlining fetched markup.
// Kept separate so they can be unit-tested without a DOM (see test/).

// Defense-in-depth: SVGs are sanitized at upload. Strip the obvious
// script vectors again before inlining fetched markup.
export function sanitizeSvg(svg: string): string {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/\son\w+\s*=\s*"[^"]*"/gi, '')
    .replace(/\son\w+\s*=\s*'[^']*'/gi, '');
}

// Drop intrinsic width/height so the wrapper's CSS controls size, and let the
// inner svg fill the box. Color comes from `currentColor` inheriting the
// wrapper's CSS `color`. Runs sanitizeSvg first.
export function normalizeSvg(svg: string): string {
  return sanitizeSvg(svg).replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    const cleaned = attrs
      .replace(/\swidth\s*=\s*"[^"]*"/i, '')
      .replace(/\sheight\s*=\s*"[^"]*"/i, '');
    return `<svg${cleaned} width="100%" height="100%" focusable="false">`;
  });
}
