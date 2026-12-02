/**
 * Colour parsing/composition helpers — ported verbatim (behaviour-preserving) from the
 * Entangled Worlds studio `colorControl.js`, so the library's `ColorControl` emits the exact
 * same `{ color, alpha, cssColor }` payload EW consumers expect. Pure, framework-free.
 */

export function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

/** 0–255 integer → two-digit lowercase hex. Non-finite input is treated as 0 (never "NaN"). */
export function toHex(n: number): string {
  const v = Number.isFinite(n) ? n : 0;
  return clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
}

export interface RGB {
  r: number;
  g: number;
  b: number;
}

/** Parse `#rgb` / `#rrggbb` (alpha ignored here) to channel ints; falls back to white. */
export function hexToRgb(hex: string): RGB {
  let h = (hex || "").trim().replace(/^#/, "");
  if (h.length === 3 || h.length === 4) {
    h = h
      .slice(0, 3)
      .split("")
      .map((c) => c + c)
      .join("");
  }
  const int = parseInt(h.slice(0, 6), 16);
  if (!Number.isFinite(int)) return { r: 255, g: 255, b: 255 };
  return { r: (int >> 16) & 255, g: (int >> 8) & 255, b: int & 255 };
}

export interface ParsedColor {
  /** 6-digit `#rrggbb` (lowercase). */
  hex: string;
  /** 0..1 */
  alpha: number;
}

/**
 * Parse a CSS colour string into `{ hex, alpha }`. Accepts `#rgb`, `#rgba`, `#rrggbb`,
 * `#rrggbbaa`, `rgb(...)`, and `rgba(...)`. Anything unrecognised → white, opaque.
 */
export function parseColorWithAlpha(input: string): ParsedColor {
  const value = (input || "").trim();
  if (!value) return { hex: "#ffffff", alpha: 1 };

  if (value.startsWith("#")) {
    let h = value.slice(1);
    if (h.length === 3) h = h.split("").map((c) => c + c).join("");
    if (h.length === 4) {
      const a = parseInt(h[3] + h[3], 16) / 255;
      h = h.slice(0, 3).split("").map((c) => c + c).join("");
      return { hex: `#${h}`, alpha: clamp(a, 0, 1) };
    }
    if (h.length === 8) {
      const a = parseInt(h.slice(6, 8), 16) / 255;
      return { hex: `#${h.slice(0, 6)}`, alpha: clamp(a, 0, 1) };
    }
    return { hex: `#${h.slice(0, 6).padEnd(6, "0")}`, alpha: 1 };
  }

  const m = value.match(/rgba?\(([^)]+)\)/i);
  if (m) {
    // Accept legacy comma syntax AND modern space/slash syntax:
    // rgb(255,0,0) · rgb(255 0 0) · rgba(255 0 0 / 50%).
    const parts = m[1].split(/[\s,/]+/).map((p) => p.trim()).filter(Boolean);
    const [r, g, b, aRaw] = parts;
    let a = 1;
    if (aRaw !== undefined) a = aRaw.endsWith("%") ? parseFloat(aRaw) / 100 : parseFloat(aRaw);
    return {
      hex: `#${toHex(parseFloat(r))}${toHex(parseFloat(g))}${toHex(parseFloat(b))}`,
      alpha: clamp(Number.isFinite(a) ? a : 1, 0, 1),
    };
  }

  return { hex: "#ffffff", alpha: 1 };
}

/** `#rrggbb` + alpha → `#rrggbb` when alpha≈1, else `rgba(r,g,b,a)`. */
export function composeColor(hex: string, alpha: number): string {
  const a = clamp(Number.isFinite(alpha) ? alpha : 1, 0, 1);
  if (a >= 0.999) return hex;
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

export interface ColorPayload {
  /** 6-digit `#rrggbb`. */
  color: string;
  /** 0..1 */
  alpha: number;
  /** Composed CSS colour (`#rrggbb` or `rgba(...)`). */
  cssColor: string;
}

export function makeColorPayload(hex: string, alpha: number): ColorPayload {
  return { color: hex, alpha, cssColor: composeColor(hex, alpha) };
}

// ── Light colour: temperature and hue ────────────────────────────────────────
// Used to PAINT light controls (a temperature strip, a hue wheel, a live swatch). A preview of the
// colour a lamp is asked for, not a calibrated conversion: what the lamp itself shows is the lamp's.

/** The temperature span a light control shows by default, in kelvin. */
export const KELVIN_RANGE: readonly [number, number] = [2300, 10000];

/**
 * A colour temperature as channels 0–255: the usual blackbody curve fit (Tanner Helland's), good
 * from 1000 K to 40000 K. Warm below 6600 K, cool above it.
 */
export function kelvinToRgb(kelvin: number): RGB {
  const t = clamp(Number.isFinite(kelvin) ? kelvin : 6600, 1000, 40000) / 100;
  const r = t <= 66 ? 255 : 329.698727446 * Math.pow(t - 60, -0.1332047592);
  const g = t <= 66
    ? 99.4708025861 * Math.log(t) - 161.1195681661
    : 288.1221695283 * Math.pow(t - 60, -0.0755148492);
  const b = t >= 66 ? 255 : t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  return { r: clamp(Math.round(r), 0, 255), g: clamp(Math.round(g), 0, 255), b: clamp(Math.round(b), 0, 255) };
}

/**
 * A green–magenta shift (−10 green … +10 magenta, 0 none) on top of a colour: the "G/M" of a CCT
 * light. Pulls the green channel down for magenta and the red and blue down for green.
 */
export function shiftGreenMagenta({ r, g, b }: RGB, gm: number): RGB {
  const k = clamp(Number.isFinite(gm) ? gm : 0, -10, 10) / 10;
  const keep = (v: number, share: number) => clamp(Math.round(v * (1 - share)), 0, 255);
  return k >= 0
    ? { r, g: keep(g, k * 0.35), b }
    : { r: keep(r, -k * 0.35), g, b: keep(b, -k * 0.35) };
}

/** Hue (0–360) and saturation (0–1) at full intensity as channels 0–255: white at 0, the pure hue at 1. */
export function hueToRgb(hue: number, saturation: number): RGB {
  const h = ((((Number.isFinite(hue) ? hue : 0) % 360) + 360) % 360) / 60;
  const s = clamp(Number.isFinite(saturation) ? saturation : 0, 0, 1);
  const x = 1 - Math.abs((h % 2) - 1);
  const [r, g, b] = h < 1 ? [1, x, 0] : h < 2 ? [x, 1, 0] : h < 3 ? [0, 1, x] : h < 4 ? [0, x, 1] : h < 5 ? [x, 0, 1] : [1, 0, x];
  const ch = (c: number) => Math.round(255 * (1 - s * (1 - c)));
  return { r: ch(r), g: ch(g), b: ch(b) };
}

/** Channels 0–255 as `#rrggbb`. */
export function rgbToHex({ r, g, b }: RGB): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

/** Colour stops for a temperature strip from `min` to `max` kelvin, warm to cool, evenly spaced in
 *  kelvin so they line up with a slider whose value is the temperature. */
export function kelvinStops(min = KELVIN_RANGE[0], max = KELVIN_RANGE[1], count = 9): string[] {
  const n = Math.max(2, Math.round(count));
  return Array.from({ length: n }, (_, i) => rgbToHex(kelvinToRgb(min + ((max - min) * i) / (n - 1))));
}

/** Colour stops for a hue strip, 0° to 360°, at the given saturation (0–1). */
export function hueStops(saturation = 1): string[] {
  return [0, 60, 120, 180, 240, 300, 360].map((h) => rgbToHex(hueToRgb(h, saturation)));
}
