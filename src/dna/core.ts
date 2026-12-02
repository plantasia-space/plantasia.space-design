// Core engine: common types, RNG, and L-system generation

export type Weighted = { p: number; out: string };
export type Rule = string | Weighted | Array<Weighted>;
export type Rules = Record<string, Rule>;

export interface Interpreter<Out = unknown> {
  reset(seed: number): void;
  step(sym: string): void;
  output(): Out;
}

export type ModelKind = "flora" | "geography" | "fauna" | "society" | "history";

export interface ModelSpec<Cfg = unknown, Out = unknown, ICfg = Cfg> {
  kind: ModelKind;
  defaults: Cfg;
  rules: Rules;
  alphabet: string[];
  interpreter: (cfg: ICfg) => Interpreter<Out>;
}

// Seeded RNG (mulberry32) and deterministic helpers
export function mulberry32(a: number) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashStringToSeed(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 65599 + s.charCodeAt(i)) | 0;
  return h >>> 0;
}

// New: derive a deterministic seed from arbitrary parts
export function seedFromParts(...parts: Array<string | number | undefined | null>): number {
  return hashStringToSeed(parts.map((p) => (p ?? "") + "").join("|"));
}

// Deterministic generator with weighted alternatives
export function generateString(axiom: string, rules: Rules, iterations: number, rng: () => number) {
  function pickWeighted(alts: Array<Weighted>) {
    const r = rng();
    let acc = 0;
    for (const a of alts) {
      acc += a.p;
      if (r <= acc) return a.out;
    }
    return alts[alts.length - 1].out;
  }

  let s = axiom;
  for (let i = 0; i < iterations; i++) {
    let next = "";
    for (const ch of s) {
      const rule = rules[ch];
      if (!rule) {
        next += ch;
      } else if (Array.isArray(rule)) {
        next += pickWeighted(rule);
      } else if (typeof rule === "object" && rule && "p" in rule) {
        next += pickWeighted([rule as Weighted]);
      } else {
        next += rule as string;
      }
    }
    s = next;
    if (s.length > 400_000) break;
  }
  return s;
}
