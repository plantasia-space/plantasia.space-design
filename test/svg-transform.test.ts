// Offline unit test for the <Icon> SVG transforms. Bundled with esbuild and run
// under node (see the run command in the morning notes / package script).
import { sanitizeSvg, normalizeSvg } from '../src/react/icons/svg-transform';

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

const n = normalizeSvg(malicious);
assert(/<svg[^>]*\bwidth="100%"/.test(n), 'normalize sets width 100%');
assert(/<svg[^>]*\bheight="100%"/.test(n), 'normalize sets height 100%');
assert(!/<svg[^>]*\bwidth="24"/.test(n), 'normalize strips intrinsic width');
assert(!/<svg[^>]*\bheight="24"/.test(n), 'normalize strips intrinsic height');
assert(/viewBox="0 0 24 24"/.test(n), 'normalize keeps viewBox');
assert(/fill="currentColor"/.test(n), 'normalize keeps currentColor');
assert(!/<script/i.test(n), 'normalize also sanitizes');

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
