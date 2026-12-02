// Allowlist sanitizer for fetched icon markup, used wherever a DOM exists (see sanitizeSvg).
//
// The markup is parsed with the same HTML parser that innerHTML uses, so what is checked here
// is exactly what would be inlined: entities are already decoded (`&#106;avascript:` is plain
// `javascript:` by now), and parser quirks can't hide a handler from the check. Anything not on
// the lists below is dropped: unknown elements with their whole subtree (`foreignObject`,
// `script`, `iframe`, HTML that broke out of the svg), unknown attributes (every `on*` handler).
// Links may only point inside the icon (`#id`), so `<use href>` can't pull in another document,
// and CSS may not load anything from outside it.

const SVG_NS = 'http://www.w3.org/2000/svg';

const ELEMENTS = new Set([
  'svg', 'g', 'defs', 'symbol', 'use', 'title', 'desc', 'metadata', 'style', 'switch', 'a',
  'path', 'rect', 'circle', 'ellipse', 'line', 'polyline', 'polygon',
  'text', 'tspan', 'textpath',
  'lineargradient', 'radialgradient', 'stop', 'pattern',
  'clippath', 'mask', 'marker',
  'animate', 'animatetransform', 'animatemotion', 'mpath', 'set',
  'filter', 'feblend', 'fecolormatrix', 'fecomponenttransfer', 'fecomposite',
  'feconvolvematrix', 'fediffuselighting', 'fedisplacementmap', 'fedistantlight',
  'fedropshadow', 'feflood', 'fefunca', 'fefuncb', 'fefuncg', 'fefuncr',
  'fegaussianblur', 'femerge', 'femergenode', 'femorphology', 'feoffset',
  'fepointlight', 'fespecularlighting', 'fespotlight', 'fetile', 'feturbulence',
]);

const ANIMATIONS = new Set(['animate', 'animatetransform', 'animatemotion', 'set']);

const ATTRIBUTES = new Set([
  // structure + identity
  'id', 'class', 'style', 'xmlns', 'xmlns:xlink', 'version', 'xml:space', 'type', 'media',
  'role', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-hidden', 'focusable',
  'viewbox', 'preserveaspectratio', 'transform', 'transform-origin', 'transform-box',
  'href', 'xlink:href',
  'requiredfeatures', 'requiredextensions', 'systemlanguage',
  // geometry
  'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry', 'fx', 'fy', 'fr',
  'width', 'height', 'd', 'points', 'pathlength',
  // paint
  'fill', 'fill-opacity', 'fill-rule', 'clip-rule', 'clip-path', 'clip', 'mask', 'filter',
  'opacity', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity',
  'color', 'display', 'visibility', 'overflow', 'vector-effect', 'shape-rendering',
  'paint-order', 'mix-blend-mode', 'isolation', 'color-interpolation', 'pointer-events',
  'color-interpolation-filters', 'image-rendering', 'text-rendering', 'mask-type',
  // gradients, patterns, clips, masks, markers
  'gradientunits', 'gradienttransform', 'spreadmethod', 'offset', 'stop-color', 'stop-opacity',
  'patternunits', 'patterncontentunits', 'patterntransform', 'clippathunits',
  'maskunits', 'maskcontentunits', 'marker', 'marker-start', 'marker-mid', 'marker-end',
  'markerwidth', 'markerheight', 'markerunits', 'refx', 'refy', 'orient',
  // animation (the animated attribute is checked separately)
  'attributename', 'attributetype', 'from', 'to', 'by', 'values', 'dur', 'begin', 'end',
  'repeatcount', 'repeatdur', 'calcmode', 'keytimes', 'keysplines', 'keypoints', 'additive',
  'accumulate', 'restart', 'min', 'max', 'path',
  // filters
  'filterunits', 'primitiveunits', 'in', 'in2', 'result', 'stddeviation', 'dx', 'dy',
  'mode', 'operator', 'k1', 'k2', 'k3', 'k4', 'tablevalues', 'slope', 'intercept',
  'amplitude', 'exponent', 'flood-color', 'flood-opacity', 'lighting-color', 'radius',
  'scale', 'xchannelselector', 'ychannelselector', 'edgemode', 'kernelmatrix', 'order',
  'basefrequency', 'numoctaves', 'seed', 'stitchtiles', 'surfacescale', 'diffuseconstant',
  'specularconstant', 'specularexponent', 'azimuth', 'elevation', 'pointsatx', 'pointsaty',
  'pointsatz', 'limitingconeangle', 'z',
  // text
  'font-family', 'font-size', 'font-weight', 'font-style', 'font-variant', 'text-anchor',
  'text-decoration', 'writing-mode', 'baseline-shift',
  'dominant-baseline', 'alignment-baseline', 'letter-spacing', 'word-spacing',
  'textlength', 'lengthadjust', 'startoffset', 'rotate',
]);

// Plain-text attributes: shown or matched, never read as CSS, so any value is fine.
const TEXT_ATTRIBUTES = new Set([
  'id', 'class', 'role', 'aria-label', 'aria-labelledby', 'aria-describedby', 'aria-hidden',
  'xmlns', 'xmlns:xlink', 'version', 'xml:space', 'type', 'media', 'systemlanguage',
  'requiredfeatures', 'requiredextensions', 'font-family',
]);

// CSS escapes (`\75 rl(`) could spell a function past the checks below, so they are decoded first.
function decodeCssEscapes(css: string): string {
  return css
    .replace(/\\([0-9a-f]{1,6})\s?/gi, (_m, hex: string) => {
      const code = parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '�';
    })
    .replace(/\\(.)/g, '$1');
}

// Every `url(...)` must name an id inside the icon. Other functions that load a resource
// (`image-set`, `image`, `src`, `element`, `cross-fade`), `@import`, script schemes and
// `position` (an icon that pins itself over the page) are refused outright.
function safeCss(value: string): boolean {
  const css = decodeCssEscapes(value).replace(/\/\*[\s\S]*?\*\//g, '');
  if (/@import|expression\s*\(|javascript:|position\s*:/i.test(css)) return false;
  if (/(?:image-set|image|src|element|cross-fade)\s*\(/i.test(css)) return false;
  const urls = css.match(/url\s*\(\s*['"]?\s*[^'")\s]*/gi) ?? [];
  return urls.every((u) => /url\s*\(\s*['"]?\s*#/i.test(u));
}

const isLink = (name: string) => name === 'href' || name === 'xlink:href';

// An animation may not retarget a link or a handler: `<set attributeName="href" to="javascript:…">`
// would turn an allowed `#id` link into a script link after the checks above.
function safeAnimation(el: Element): boolean {
  const target = (el.getAttribute('attributeName') ?? '').trim().toLowerCase();
  return !isLink(target) && !target.startsWith('on') && !target.endsWith(':href');
}

function keepAttribute(name: string, value: string): boolean {
  if (!ATTRIBUTES.has(name)) return false;
  if (isLink(name)) return /^\s*#/.test(value);
  return TEXT_ATTRIBUTES.has(name) || safeCss(value);
}

function cleanElement(el: Element): void {
  for (const attr of Array.from(el.attributes)) {
    if (!keepAttribute(attr.name.toLowerCase(), attr.value)) el.removeAttributeNode(attr);
  }
  for (const child of Array.from(el.childNodes)) {
    if (child.nodeType === 1) {
      const c = child as Element;
      const name = c.localName.toLowerCase();
      if (c.namespaceURI !== SVG_NS || !ELEMENTS.has(name)) c.remove();
      else if (ANIMATIONS.has(name) && !safeAnimation(c)) c.remove();
      else cleanElement(c);
    } else if (child.nodeType !== 3) {
      // comments, processing instructions: nothing an icon needs
      child.remove();
    }
  }
  if (el.localName.toLowerCase() === 'style' && !safeCss(el.textContent ?? '')) el.remove();
}

/** Parse `svg` as innerHTML would and keep only the allowlisted elements and attributes.
 *  Returns the first `<svg>`'s markup, or '' when there is none. */
export function sanitizeSvgDom(svg: string): string {
  const doc = new DOMParser().parseFromString(svg, 'text/html');
  const root = doc.body.querySelector('svg');
  if (!root || root.namespaceURI !== SVG_NS) return '';
  cleanElement(root);
  return root.outerHTML;
}
