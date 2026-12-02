// Offline unit test for the <Icon> SVG transforms. Bundled with esbuild and run
// under node (see the run command in the morning notes / package script).
import { sanitizeSvgRegex as sanitizeSvg, normalizeSvg } from '../src/react/icons/svg-transform';

let failed = 0;
function assert(cond: boolean, msg: string) {
  if (cond) {
    console.log('ok   -', msg);
  } else {
    console.error('FAIL -', msg);
    failed++;
  }
}

const malicious =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">' +
  '<script>alert(1)</script>' +
  '<path onclick="hack()" onload=\'x()\' d="M19.67 10.75C19.58 10.83 19.37"/>' +
  '</svg>';

const s = sanitizeSvg(malicious);
assert(!/<script/i.test(s), 'sanitize removes <script>');
assert(!/onclick/i.test(s), 'sanitize removes onclick handler');
assert(!/onload/i.test(s), 'sanitize removes onload handler');
assert(/d="M19\.67/.test(s), 'sanitize keeps path data');

// Handlers in the forms an HTML parser also accepts: unquoted, after `/`, glued
// to the previous quoted value, back to back; and javascript: links.
const evasive = [
  '<svg/onload=alert(1) viewBox="0 0 24 24">',
  '<path d="M0 0"onclick="a()"onmouseover=\'b()\' fill="red"/>',
  '<image href=x onerror=alert(2)>',
  '<a href="javascript:alert(3)"><path d="M1 1"/></a>',
  "<a xlink:href=' javascript:alert(4)'><path d=\"M2 2\"/></a>",
  '<script src="x.js"/>',
  '</svg>',
].join('');
const e = sanitizeSvg(evasive);
assert(!/\bon[a-z]+\s*=/i.test(e), 'sanitize removes unquoted, slash-led and glued handlers');
assert(!/javascript:/i.test(e), 'sanitize removes javascript: links');
assert(!/<script/i.test(e), 'sanitize removes an unclosed <script>');
assert(/d="M0 0"/.test(e) && /fill="red"/.test(e) && /viewBox="0 0 24 24"/.test(e), 'sanitize keeps the drawing');
assert(/<image href=x\s*>/.test(e), 'sanitize keeps a plain href');

const n = normalizeSvg(malicious);
assert(/<svg[^>]*\bwidth="100%"/.test(n), 'normalize sets width 100%');
assert(/<svg[^>]*\bheight="100%"/.test(n), 'normalize sets height 100%');
assert(!/<svg[^>]*\bwidth="24"/.test(n), 'normalize strips intrinsic width');
assert(!/<svg[^>]*\bheight="24"/.test(n), 'normalize strips intrinsic height');
assert(/viewBox="0 0 24 24"/.test(n), 'normalize keeps viewBox');
assert(/fill="currentColor"/.test(n), 'normalize keeps currentColor');
assert(!/<script/i.test(n), 'normalize also sanitizes');

// The inlined svg must declare its own size class. Button sizes descendant svgs
// via `[&_svg:not([class*='size-'])]:size-4`, which would otherwise pin the icon
// to 16px inside a correctly sized wrapper. Carrying a `size-` class opts out.
assert(/<svg[^>]*\bclass="[^"]*\bsize-full\b/.test(n), 'normalize adds size-full class');
assert(
  /class="[^"]*size-/.test(n),
  'normalized svg matches [class*="size-"] so Button\'s descendant rule skips it',
);

// An existing class on the fetched markup is preserved, not clobbered — in every
// quoting style. A form that merging misses but detection sees would silently leave
// the svg with no size class, which is exactly the bug this guards against.
const classed = normalizeSvg('<svg class="brand-mark" viewBox="0 0 24 24"><path d="M1 1"/></svg>');
assert(/class="brand-mark size-full"/.test(classed), 'normalize merges into an existing class');
assert((classed.match(/\sclass=/g) || []).length === 1, 'normalize emits exactly one class attr');

const singleQuoted = normalizeSvg("<svg class='brand-mark' viewBox='0 0 24 24'><path d='M1 1'/></svg>");
assert(/class="brand-mark size-full"/.test(singleQuoted), 'normalize merges a single-quoted class');
assert(
  (singleQuoted.match(/\sclass\s*=/g) || []).length === 1,
  'single-quoted class yields exactly one class attr',
);

const unquoted = normalizeSvg('<svg class=brand-mark viewBox="0 0 24 24"><path d="M1 1"/></svg>');
assert(/class="brand-mark size-full"/.test(unquoted), 'normalize merges an unquoted class');
assert(
  (unquoted.match(/\sclass\s*=/g) || []).length === 1,
  'unquoted class yields exactly one class attr',
);

// Single-quoted intrinsic dimensions must be stripped too, not left to fight the 100%.
const sqDims = normalizeSvg("<svg width='512' height='512' viewBox='0 0 512 512'><path d='M1 1'/></svg>");
assert(!/\swidth\s*=\s*'512'/.test(sqDims), 'normalize strips single-quoted intrinsic width');
assert(!/\sheight\s*=\s*'512'/.test(sqDims), 'normalize strips single-quoted intrinsic height');

// No stray literal from template interpolation.
assert(!/\.trim\(\)/.test(n) && !/\.trim\(\)/.test(classed), 'no literal .trim() leaks into markup');

// 512 brand mark with stroke currentColor (plantasia-mark shape).
const logo =
  '<svg viewBox="0 0 512 512" width="512" height="512" fill="currentColor" stroke="currentColor" stroke-width="2">' +
  '<path d="M120 112"/></svg>';
const ln = normalizeSvg(logo);
assert(/viewBox="0 0 512 512"/.test(ln), 'normalize keeps 512 viewBox');
assert(/stroke="currentColor"/.test(ln), 'normalize keeps stroke currentColor');
assert(!/\bheight="512"/.test(ln), 'normalize strips 512 height');

if (failed > 0) {
  console.error(`\n${failed} assertion(s) failed`);
  process.exit(1);
}
console.log('\nAll SVG transform assertions passed ✓');
