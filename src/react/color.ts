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
