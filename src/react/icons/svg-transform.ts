// SVG string transforms used by <Icon> when inlining fetched markup.
// They run without a DOM too, so they can be unit-tested under node (see test/).

import { sanitizeSvgDom } from './svg-sanitize-dom';

// Defense-in-depth: SVGs are sanitized at upload, and again here before inlining.
// With a DOM (every browser) the markup goes through the allowlist sanitizer in
// svg-sanitize-dom.ts. Without one, the regex below strips the obvious script
// vectors; it is a fallback only, since a regex can't follow everything a parser
// does (entities, foreign content, external references).
//
// An HTML parser (innerHTML) starts a new attribute after whitespace, after a
// `/` (`<svg/onload=…>`), and straight after a quoted value (`d="…"onload=…`),
// and takes unquoted values too — so handlers are matched at all three
// boundaries, in every quoting. `javascript:` links run on click, so an href or
// xlink:href that names one is dropped as well.
const HANDLER = /([\s/"'])on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi;
const SCRIPT_HREF =
  /([\s/"'])(?:xlink:)?href\s*=\s*(?:"\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s>]*)/gi;

export function sanitizeSvg(svg: string): string {
  if (typeof DOMParser !== 'undefined') return sanitizeSvgDom(svg);
  return sanitizeSvgRegex(svg);
}

export function sanitizeSvgRegex(svg: string): string {
  let out = svg.replace(/<script\b[\s\S]*?<\/script\s*>/gi, '').replace(/<script\b[^>]*>/gi, '');
  // Each match consumes the boundary before it, so a handler right after a
  // removed one (`"…"onclick="a"onload="b"`) is caught by the next pass.
  // (No lookbehind: older Safari can't parse it, and this module loads everywhere.)
  for (let prev = ''; prev !== out; ) {
    prev = out;
    out = out.replace(HANDLER, '$1').replace(SCRIPT_HREF, '$1');
  }
  return out;
}

// Drop intrinsic width/height so the wrapper's CSS controls size, and let the
// inner svg fill the box. Color comes from `currentColor` inheriting the
// wrapper's CSS `color`. Runs sanitizeSvg first.
//
// The inlined svg also carries `size-full` so it sizes itself rather than
// inheriting whatever an ancestor imposes on descendant svgs. Button ships
// `[&_svg:not([class*='size-'])]:size-4` — a *descendant* rule that would
// otherwise pin this svg to 16px inside a correctly sized wrapper (the wrapper
// takes the caller's `size-*`, the inner svg has none), leaving the icon small
// and stuck in the corner. That rule skips any svg already carrying a `size-`
// class, so declaring one here opts out. It also wins where the utility CSS is
// absent: the `width`/`height="100%"` attributes still apply.
export function normalizeSvg(svg: string): string {
  return sanitizeSvg(svg).replace(/<svg\b([^>]*)>/i, (_m, attrs: string) => {
    // Matches double-quoted, single-quoted and unquoted class values. Detection and
    // merging must cover exactly the same shapes: if one recognises a form the other
    // misses, the attribute is left as-is AND the fallback is skipped, so the svg ends
    // up with no size class at all — the very case this is here to prevent.
    let merged = false;
    const cleaned = attrs
      .replace(/\swidth\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, '')
      .replace(/\sheight\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/i, '')
      .replace(
        /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i,
        (_c, dq?: string, sq?: string, uq?: string) => {
          merged = true;
          return ` class="${`${dq ?? sq ?? uq ?? ''} size-full`.trim()}"`;
        },
      );
    const withClass = merged ? cleaned : `${cleaned} class="size-full"`;
    return `<svg${withClass} width="100%" height="100%" focusable="false">`;
  });
}
