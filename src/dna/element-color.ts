// The colour a world's DNA figures are drawn in.
//
// It comes from the world's elemental style matrix — the same authored value the release
// carries — so it is as reproducible as the geometry, and any app drawing a world's figure
// arrives at the same colour rather than inventing its own.
//
// The arithmetic is preserved exactly from the app that authored the released images.

export type StyleMatrix = { x: number; y: number };

export type ElementColor = {
  hex: string;
  /** `rgb(r, g, b)` — the form passes this string straight to the canvas stroke. */
  rgb: string;
};

function hslToHex(h: number, s: number, l: number): string {
  s /= 100;
  l /= 100;
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const toHex = (x: number) =>
    Math.round(x * 255)
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(f(0))}${toHex(f(8))}${toHex(f(4))}`;
}

function hexToRgbString(hex: string): string {
  const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  if (!m) return "rgb(0, 0, 0)";
  const r = parseInt(m[1], 16),
    g = parseInt(m[2], 16),
    b = parseInt(m[3], 16);
  return `rgb(${r}, ${g}, ${b})`;
}

/**
 * Map a style matrix to the world's deterministic element colour.
 *
 * `x` runs water (-1) to fire (+1) and `y` earth (-1) to air (+1). X is mirrored so fire and
 * water sit on the expected side without rotating the air/earth axis.
 */
export function deriveElementColor(matrix: StyleMatrix = { x: 0, y: 0 }): ElementColor {
  const clamp = (v: number) => Math.max(-1, Math.min(1, v));
  const x = clamp(matrix.x);
  const y = clamp(matrix.y);
  const mirroredX = -x;
  const angle = Math.atan2(y, mirroredX);
  let hue = ((angle + Math.PI) / (2 * Math.PI)) * 360;
  hue = (Math.round(hue) + 360) % 360;
  const sat = 85;
  const light = 55;
  const hex = hslToHex(hue, sat, light);
  return { hex, rgb: hexToRgbString(hex) };
}
