import {
  generateString,
  hashStringToSeed,
  ModelSpec,
  mulberry32,
  Rules,
} from "./core";
import { Turtle2DInterpreter } from "./turtle2d";

type ModelConfig = {
  angle: number;
  startAngle: number;
  baseStep: number;
  lengthDecay: number;
  axiom: string;
  step?: number;
  rules?: Rules;
  worldId?: string | number;
};

type InterpreterConfig = { angle: number; startAngle: number; step: number };

export const registry = {
  flora: {
    kind: "flora",
    defaults: { angle: 25, startAngle: -90, baseStep: 6, lengthDecay: 0.62, axiom: "X" },
    rules: { X: "F-[[X]+X]+F[+FX]-X", F: "FF" } as Rules,
    alphabet: ["F", "f", "+", "-", "[", "]", "X"],
    interpreter: (cfg: { angle: number; startAngle: number; step: number }) =>
      new Turtle2DInterpreter({ angle: cfg.angle, startAngle: cfg.startAngle, step: cfg.step }),
  },
  rivers: {
    kind: "geography",
    defaults: { angle: 22.5, startAngle: -90, baseStep: 5, lengthDecay: 1, axiom: "S" },
    rules: { S: "F[+S][-S]FS", F: "FF" } as Rules,
    alphabet: ["F", "+", "-", "[", "]", "S"],
    interpreter: (cfg: { angle: number; startAngle: number; step: number }) =>
      new Turtle2DInterpreter({ angle: cfg.angle, startAngle: cfg.startAngle, step: cfg.step }),
  },
  hilbert: {
    kind: "geography",
    defaults: { angle: 90, startAngle: 0, baseStep: 5, lengthDecay: 1, axiom: "L" },
    rules: { L: "+RF-LFL-FR+", R: "-LF+RFR+FL-" } as Rules,
    alphabet: ["F", "+", "-", "L", "R"],
    interpreter: (cfg: { angle: number; startAngle: number; step: number }) =>
      new Turtle2DInterpreter({ angle: cfg.angle, startAngle: cfg.startAngle, step: cfg.step }),
  },
  dragon: {
    kind: "fauna",
    defaults: { angle: 90, startAngle: 0, baseStep: 5, lengthDecay: 1, axiom: "FX" },
    // Heighway dragon (variable via rules override)
    rules: { X: "X+YF+", Y: "-FX-Y" } as Rules,
    alphabet: ["F", "+", "-", "X", "Y"],
    interpreter: (cfg: { angle: number; startAngle: number; step: number }) =>
      new Turtle2DInterpreter({ angle: cfg.angle, startAngle: cfg.startAngle, step: cfg.step }),
  },
  square: {
    kind: "society",
    defaults: { angle: 90, startAngle: 0, baseStep: 5, lengthDecay: 1, axiom: "X" },
    rules: { X: "XF-F+F-XF+F+XF-F+F-X", F: "F" } as Rules,
    alphabet: ["F", "+", "-", "X"],
    interpreter: (cfg: { angle: number; startAngle: number; step: number }) =>
      new Turtle2DInterpreter({ angle: cfg.angle, startAngle: cfg.startAngle, step: cfg.step }),
  },
} satisfies Record<string, ModelSpec<ModelConfig, unknown, InterpreterConfig>>;

export type Registry = typeof registry;

export function runModel(
  kind: keyof Registry,
  cfg: Partial<ModelConfig>,
  iterations: number,
  seedKey: string
) {
  const spec = registry[kind];
  // Prefer a provided worldId as the unique seed source, fall back to seedKey
  const seedSource = String(cfg?.worldId ?? seedKey);
  const seed = hashStringToSeed(seedSource);
  const rng = mulberry32(seed);
  const baseStep = cfg.baseStep ?? spec.defaults.baseStep;
  const lengthDecay = cfg.lengthDecay ?? spec.defaults.lengthDecay;
  const step = cfg.step ?? baseStep * Math.pow(lengthDecay ?? 1, Math.max(0, iterations - 1));
  const interp = spec.interpreter({
    angle: cfg.angle ?? spec.defaults.angle,
    startAngle: cfg.startAngle ?? spec.defaults.startAngle,
    step,
  });
  interp.reset();
  const axiom = cfg.axiom ?? spec.defaults.axiom ?? "X";
  const rules: Rules = cfg.rules ?? spec.rules;
  const str = generateString(axiom, rules, iterations, rng);
  for (const ch of str) interp.step(ch);
  return interp.output();
}
