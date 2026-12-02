// The writer. A figure is { name, width, height, T, data }: it becomes <name>-dark.svg and
// <name>-light.svg (the picture, which the page shows as it is and then puts on its stage) and
// <name>.json (what moves and what a tap plays). The two carry the same build id, so the runtime
// refuses a picture from another build: rebuild and commit them together.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import * as k from "./kit";
import { CSS, type Stage } from "./stage";
import { runtimeSource } from "./source";
import type { FigureData } from "./types";

export interface Figure {
  name: string;
  width: number;
  height: number;
  T: Stage;
  /** What moves: tracks, movers, links, events, spin, anchors, elseTap, the rest time. */
  data: FigureData;
}

export interface EmitOptions {
  /** Where the picture and the data go (the page's static folder). */
  out: string;
  /** Also write a bare page per theme here, `preview-<name>-<theme>.html`, for the checks. */
  preview?: string | null;
  /** Say what was written. */
  quiet?: boolean;
}

export function emit(fig: Figure, { out, preview, quiet }: EmitOptions) {
  const { name, T, data, width } = fig;
  const scene = { rest: 0, tracks: {}, movers: [], links: [], events: [], spin: [], ...data, camera: T.camera(), parts: T.parts };
  const build = createHash("sha256").update(T.svg(name, { style: CSS }) + JSON.stringify(scene)).digest("hex").slice(0, 10);
  // The page gives the description; `aria-hidden` figures are marked there too.
  const picture = (theme: k.Theme) => T.svg("", { style: CSS, standalone: theme }).replace("<svg ", `<svg data-build="${build}" `);
  mkdirSync(out, { recursive: true });
  for (const theme of ["dark", "light"] as const) writeFileSync(join(out, `${name}-${theme}.svg`), picture(theme));
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ build, width: fig.width, height: fig.height, ...scene }));
  if (!quiet) console.log("wrote", name, `${(picture("dark").length / 1024).toFixed(0)} KB drawing, ${(JSON.stringify(scene).length / 1024).toFixed(0)} KB data, ${T.items.length} items`);
  if (preview) {
    mkdirSync(preview, { recursive: true });
    const runtime = runtimeSource();
    for (const theme of ["dark", "light"] as const) {
      const script = `${runtime}\nconst SCENE = ${JSON.stringify({ build, ...scene })};\nwindow.figure = mount(document.getElementById("fig"), SCENE, { tap: (tap) => { window.taps = (window.taps || []).concat(tap); document.title = "tap " + tap.kind; }, count: (n) => { document.body.dataset.count = n; } });`;
      writeFileSync(join(preview, `preview-${name}-${theme}.html`), k.pageHtml({ title: name, theme, width, body: `<div id="fig" class="iso-stage">${picture(theme)}</div>`, script }));
    }
  }
}

/**
 * A build script's whole job, from the script itself: `buildFigures(import.meta.url, [hero, row])`.
 * Writes each figure beside the script, or into `out` (relative to the script). On the command line,
 * `--out=<dir>` (relative to where it runs) overrides it, `--only=a,b` builds those figures alone, and
 * `--preview` also writes the bare preview pages beside the script, for `ps-anatomy check`.
 */
export function buildFigures(script: string | URL, figures: Array<Figure | (() => Figure)>, { out }: { out?: string } = {}) {
  const here = dirname(fileURLToPath(script));
  const argv = process.argv.slice(2);
  const flag = (name: string) => argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const dir = flag("out") ? resolve(flag("out")!) : resolve(here, out ?? ".");
  const only = flag("only")?.split(",");
  const preview = argv.includes("--preview") ? here : null;
  for (const item of figures) {
    const fig = typeof item === "function" ? item() : item;
    if (only && !only.includes(fig.name)) continue;
    emit(fig, { out: dir, preview });
  }
}
