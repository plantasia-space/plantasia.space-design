#!/usr/bin/env node
// Adapted from Anatomy (MIT License, © 2026 Ryan), an isometric figure kit; the license is LICENSE-anatomy in the folder above.
// ps-anatomy: build and check anatomy figures from any repo.
//
//   ps-anatomy run <build.ts|build.mjs> [args]   run a figure's build script (a .ts one is transpiled first)
//   ps-anatomy check [dir | page.html ...]       the line check on every preview page (exit 1 if an end floats)
//   ps-anatomy lines <page> [--out marks.png]    the line check on one page, ringing each floating end
//   ps-anatomy capture <page> [--out shot.png]   a picture of the figure in headless Chrome
//   ps-anatomy drive <page> '<actions JSON>'     move, click, press keys, wait, shoot, check
//
// It needs Node 20.10+ and Chrome (or CHROME_PATH). `run` on a .ts script uses the repo's own typescript.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { openPage, type Page } from "./chrome";
import { LINE_ENDS, type LineEndProblem } from "./line-ends";

const HELP = `ps-anatomy: build and check anatomy figures.

  ps-anatomy run <build.ts|build.mjs> [args]
      Run a figure's build script. A .ts script is transpiled with the repo's own typescript first.

  ps-anatomy check [dir | page.html ...] [--tolerance 1]
      The line check on every preview-*.html in dir (default: here), dark and light.
      Every texture line must end on something. Exits 1 if any end floats.

  ps-anatomy lines <page> [--out marks.png] [--select css] [--tolerance 1] [--wait 1500]
      The line check on one page; --out writes the figure with each floating end ringed.

  ps-anatomy capture <page> [options]
      --out <png> (capture.png) --width <px> (1440; 390 for a phone) --height <px> (1000)
      --scale <n> (2) --wait <ms> (2500) --select <css> (#fig, else the first svg)
      --zoom <x,y,w,h> --zoom-scale <n> (4) --times <ms,...> --reduced --theme <dark|light>

  ps-anatomy drive <page> '<actions JSON>' | --actions steps.json [--width --height --scale --reduced --theme]
      ["wait", ms] ["scroll", sel] ["move", sel, fx, fy] ["click", sel, fx?, fy?]
      ["drag", sel, fx0, fy0, fx1, fy1, steps?] ["key", key, sel?] ["eval", js] ["until", js, ms?]
      ["shot", out.png, sel?, scale?] ["lines", out.png?, sel?, { tolerance }]
      A missing selector means #fig, else the first svg. Fractions are 0..1 across the element.

The checks need Node 20.10+ and Chrome or Chromium (set CHROME_PATH if it is somewhere else).`;

type Args = { rest: string[]; flags: Record<string, string | true> };
function parse(argv: string[], booleans: string[] = []): Args {
  const rest: string[] = [];
  const flags: Record<string, string | true> = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (!arg.startsWith("--")) rest.push(arg);
    else if (booleans.includes(arg.slice(2))) flags[arg.slice(2)] = true;
    else flags[arg.slice(2)] = argv[++i] ?? "";
  }
  return { rest, flags };
}
const num = (value: string | true | undefined, fallback: number) => (typeof value === "string" && value !== "" ? Number(value) : fallback);
const str = (value: string | true | undefined) => (typeof value === "string" ? value : undefined);
const themeOf = (value: string | true | undefined) => (value === "dark" || value === "light" ? value : null);

const TARGET = `(sel)=>{const el=sel==null?(document.querySelector("#fig")||document.querySelector("svg")||document.body):document.querySelector(sel);if(!el)throw new Error("not found: "+sel);return el}`;
const boxOf = (page: Page, sel: string | null | undefined) =>
  page.evaluate<{ x: number; y: number; w: number; h: number; sx: number; sy: number }>(`(()=>{const el=(${TARGET})(${JSON.stringify(sel ?? null)});const r=el.getBoundingClientRect();return {x:r.left,y:r.top,w:r.width,h:r.height,sx:scrollX,sy:scrollY}})()`);

type LineResult = { ends: number; lines: number; problems: LineEndProblem[] } | null;
async function lines(page: Page, { out, select, tolerance }: { out?: string; select?: string | null; tolerance?: number }) {
  const result = await page.evaluate<LineResult>(`(${LINE_ENDS})(${JSON.stringify({ select: select ?? null, show: Boolean(out), ...(tolerance === undefined ? null : { tolerance }) })})`);
  if (!result) {
    console.log("lines: the check did not run");
    return 1;
  }
  console.log(`line ends: ${result.problems.length} of ${result.ends} ends on ${result.lines} lines float`);
  for (const p of result.problems) console.log(`  ${p.what}  ${p.end}${p.mark ? " (a mark: neither end rooted)" : ""}  ${p.gap == null ? "nothing nearby" : `${p.gap.toFixed(2)} px from anything`}   at ${p.at.join(",")}   length ${p.length}   d ${p.d}…${p.opacity < 1 ? `   opacity ${p.opacity}` : ""}`);
  if (out) {
    const box = await boxOf(page, select);
    await page.screenshot(out, { x: box.x + box.sx - 4, y: box.y + box.sy - 4, width: box.w + 8, height: box.h + 8, scale: 2 });
    await page.evaluate(`(document.querySelector("[data-line-ends]")||{remove(){}}).remove()`);
    console.log(`shot ${out}`);
  }
  return result.problems.length;
}

async function withPage(target: string, options: Parameters<typeof openPage>[1], work: (page: Page) => Promise<number>) {
  const page = await openPage(target, options);
  try {
    const failed = await work(page);
    console.log(page.problems.length ? page.problems.join("\n") : "console: clean");
    return failed + page.problems.filter((p) => p.startsWith("exception")).length;
  } finally {
    page.close();
  }
}

// The line check runs with the figure still (reduced motion), so what it measures is the picture at rest.
async function check(argv: string[]) {
  const { rest, flags } = parse(argv);
  const tolerance = flags.tolerance === undefined ? undefined : num(flags.tolerance, 1);
  const pages: string[] = [];
  for (const entry of rest.length ? rest : ["."]) {
    if (statSync(entry).isDirectory()) pages.push(...readdirSync(entry).filter((f) => /^preview.*\.html$/.test(f)).sort().map((f) => join(entry, f)));
    else pages.push(entry);
  }
  if (!pages.length) {
    console.error("no preview pages found (build with --preview first)");
    return 1;
  }
  let failed = 0;
  for (const file of pages) {
    process.stdout.write(`${basename(file)}: `);
    failed += await withPage(file, { reduced: true, theme: /-light\.html$/.test(file) ? "light" : "dark" }, async (page) => {
      await page.sleep(1500);
      return lines(page, { tolerance });
    });
  }
  console.log(failed ? `\n${failed} problem(s) in ${pages.length} page(s)` : `\nall ${pages.length} page(s): line ends 0`);
  return failed ? 1 : 0;
}

async function capture(argv: string[]) {
  const { rest, flags } = parse(argv, ["reduced"]);
  if (!rest[0]) return usage();
  const out = resolve(str(flags.out) ?? "capture.png");
  const wait = num(flags.wait, 2500);
  const zoom = str(flags.zoom)?.split(",").map(Number);
  const scale = num(flags.scale, 2);
  return withPage(rest[0], { width: num(flags.width, 1440), height: num(flags.height, 1000), scale, reduced: flags.reduced === true, theme: themeOf(flags.theme) }, async (page) => {
    await page.sleep(wait);
    const select = str(flags.select);
    await page.evaluate(`(()=>{const el=(${TARGET})(${JSON.stringify(select ?? null)});el.scrollIntoView({block:"center"})})()`);
    const shoot = async (path: string) => {
      const box = await boxOf(page, select);
      const x = box.x + box.sx, y = box.y + box.sy;
      if (zoom) await page.screenshot(path, { x: x + zoom[0], y: y + zoom[1], width: zoom[2], height: zoom[3], scale: num(flags["zoom-scale"], 4) / scale });
      else await page.screenshot(path, { x: x - 6, y: y - 6, width: box.w + 12, height: box.h + 12, scale: 1 });
      return box;
    };
    const box = await shoot(out);
    const shotAt = Date.now();
    for (const delay of (str(flags.times)?.split(",").map(Number) ?? []).sort((a, b) => a - b)) {
      await page.sleep(Math.max(0, shotAt + delay - Date.now()));
      await shoot(out.replace(/\.png$/, `-${delay}.png`));
    }
    const sideways = await page.evaluate<boolean>(`document.documentElement.scrollWidth > innerWidth + 1`);
    console.log(`saved ${out}`);
    console.log(`clip ${Math.round(box.w)}x${Math.round(box.h)} · scrolls sideways: ${sideways ? "YES" : "no"}`);
    return sideways ? 1 : 0;
  });
}

const KEY_CODES: Record<string, string> = { " ": "Space", "-": "Minus", "=": "Equal", ",": "Comma", ".": "Period", "/": "Slash" };
async function drive(argv: string[]) {
  const { rest, flags } = parse(argv, ["reduced"]);
  if (!rest[0]) return usage();
  const actions: unknown[][] = typeof flags.actions === "string" ? JSON.parse(readFileSync(flags.actions, "utf8")) : JSON.parse(rest[1] ?? "[]");
  return withPage(rest[0], { width: num(flags.width, 1440), height: num(flags.height, 1100), scale: num(flags.scale, 1), reduced: flags.reduced === true, theme: themeOf(flags.theme) }, async (page) => {
    await page.sleep(1200);
    let mouse = [4, 4];
    let failed = 0;
    const mouseTo = (type: string, x: number, y: number, extra: object = {}) => page.send("Input.dispatchMouseEvent", { type, x, y, ...extra });
    for (const [kind, ...a] of actions) {
      const sel = (i: number) => (a[i] as string | null | undefined) ?? null;
      if (kind === "wait") await page.sleep(Number(a[0]));
      else if (kind === "scroll") await page.evaluate(`(${TARGET})(${JSON.stringify(sel(0))}).scrollIntoView({block:"center"})`);
      else if (kind === "move" || kind === "click") {
        const box = await boxOf(page, sel(0));
        const to = [box.x + box.w * Number(a[1] ?? 0.5), box.y + box.h * Number(a[2] ?? 0.5)];
        if (kind === "move") for (let step = 1; step <= 10; step++) {
          await mouseTo("mouseMoved", mouse[0] + ((to[0] - mouse[0]) * step) / 10, mouse[1] + ((to[1] - mouse[1]) * step) / 10);
          await page.sleep(16);
        }
        else {
          await mouseTo("mouseMoved", to[0], to[1]);
          await mouseTo("mousePressed", to[0], to[1], { button: "left", clickCount: 1 });
          await mouseTo("mouseReleased", to[0], to[1], { button: "left", clickCount: 1 });
        }
        mouse = to;
      } else if (kind === "drag") {
        const box = await boxOf(page, sel(0));
        const from = [box.x + box.w * Number(a[1]), box.y + box.h * Number(a[2])], to = [box.x + box.w * Number(a[3]), box.y + box.h * Number(a[4])];
        const steps = Math.max(1, Number(a[5] ?? 20));
        await mouseTo("mouseMoved", from[0], from[1]);
        await mouseTo("mousePressed", from[0], from[1], { button: "left", buttons: 1, clickCount: 1 });
        for (let step = 1; step <= steps; step++) {
          await mouseTo("mouseMoved", from[0] + ((to[0] - from[0]) * step) / steps, from[1] + ((to[1] - from[1]) * step) / steps, { button: "left", buttons: 1 });
          await page.sleep(16);
        }
        await mouseTo("mouseReleased", to[0], to[1], { button: "left", buttons: 0, clickCount: 1 });
        mouse = to;
      } else if (kind === "key") {
        await page.evaluate(`(()=>{const el=document.querySelector(${JSON.stringify(sel(1) ?? '[tabindex="0"]')});if(el)el.focus()})()`);
        const key = String(a[0]);
        const code = KEY_CODES[key] ?? (/^[0-9]$/.test(key) ? `Digit${key}` : key.length === 1 ? `Key${key.toUpperCase()}` : key);
        await page.send("Input.dispatchKeyEvent", { type: "keyDown", key, code, text: key === "Enter" ? "\r" : key.length === 1 ? key : undefined, windowsVirtualKeyCode: key === " " ? 32 : key === "Enter" ? 13 : 0 });
        await page.send("Input.dispatchKeyEvent", { type: "keyUp", key, code });
      } else if (kind === "eval") console.log("eval:", JSON.stringify(await page.evaluate(String(a[0]))));
      else if (kind === "until") {
        const limit = Date.now() + Number(a[1] ?? 10000);
        while (!(await page.evaluate<boolean>(`Boolean(${a[0]})`))) {
          if (Date.now() > limit) throw new Error(`until: timed out waiting for ${a[0]}`);
          await page.sleep(25);
        }
      } else if (kind === "shot") {
        const box = await boxOf(page, sel(1));
        await page.screenshot(String(a[0]), { x: box.x + box.sx - 4, y: box.y + box.sy - 4, width: box.w + 8, height: box.h + 8, scale: Number(a[2] ?? 1) });
        console.log(`shot ${a[0]}`);
      } else if (kind === "lines") failed += await lines(page, { out: (a[0] as string | null) ?? undefined, select: sel(1), tolerance: (a[2] as { tolerance?: number } | undefined)?.tolerance });
      else throw new Error(`unknown action ${String(kind)}`);
    }
    return failed;
  });
}

async function lineCommand(argv: string[]) {
  const { rest, flags } = parse(argv, ["reduced"]);
  if (!rest[0]) return usage();
  return withPage(rest[0], { reduced: true, theme: themeOf(flags.theme) ?? (/-light\.html$/.test(rest[0]) ? "light" : "dark") }, async (page) => {
    await page.sleep(num(flags.wait, 1500));
    return lines(page, { out: str(flags.out), select: str(flags.select), tolerance: flags.tolerance === undefined ? undefined : num(flags.tolerance, 1) });
  });
}

// A .mjs or .js script runs as it is. A .ts one is transpiled first, with the typescript of the repo
// it lives in: the script and the .ts files it imports (relative imports only, followed from it)
// become .mjs files in a scratch folder beside it, so packages still resolve from the repo, with
// `import.meta.url` still naming each original file (a build writes its previews beside its script).
type TS = { transpileModule: (code: string, options: object) => { outputText: string }; ModuleKind: { ESNext: number }; ScriptTarget: { ES2022: number } };
const RELATIVE = /((?:from|import)\s*\(?\s*)(["'])(\.{1,2}\/[^"']+)\2/g;
// Files keep their place relative to the repo (the nearest package.json), so the imports between them
// still line up inside the scratch folder, wherever they climb to.
function repoOf(file: string) {
  let dir = dirname(file);
  while (!existsSync(join(dir, "package.json")) && dirname(dir) !== dir) dir = dirname(dir);
  return dir;
}
function transpileGraph(ts: TS, entry: string, scratch: string) {
  const base = repoOf(entry);
  const done = new Set<string>();
  const visit = (file: string) => {
    if (done.has(file)) return;
    done.add(file);
    const next: string[] = [];
    let code = ts.transpileModule(readFileSync(file, "utf8"), { fileName: file, compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
    code = code.replace(RELATIVE, (all, lead: string, quote: string, spec: string) => {
      const target = resolve(dirname(file), `${spec.replace(/\.(ts|js)$/, "")}.ts`);
      if (!existsSync(target)) return all;
      next.push(target);
      return `${lead}${quote}${spec.replace(/\.(ts|js)$/, "")}.mjs${quote}`;
    });
    code = code.split("import.meta.url").join(JSON.stringify(pathToFileURL(file).href));
    const out = join(scratch, relative(base, file)).replace(/\.ts$/, ".mjs");
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, code);
    next.forEach(visit);
  };
  visit(entry);
}

async function run(argv: string[]) {
  const [script, ...args] = argv;
  if (!script) return usage();
  const file = resolve(script);
  let entry = file;
  let scratch: string | null = null;
  if (/\.ts$/.test(file)) {
    let ts: TS;
    try {
      ts = createRequire(file)("typescript");
    } catch {
      console.error("ps-anatomy run: a .ts build script needs typescript in this repo, or write it as .mjs");
      return 1;
    }
    scratch = mkdtempSync(join(dirname(file), ".ps-anatomy-"));
    transpileGraph(ts, file, scratch);
    entry = join(scratch, relative(repoOf(file), file)).replace(/\.ts$/, ".mjs");
  }
  const clean = () => {
    if (scratch) rmSync(scratch, { recursive: true, force: true });
    scratch = null;
  };
  return new Promise<number>((done) => {
    const child = spawn(process.execPath, [entry, ...args], { stdio: "inherit" });
    // an interrupted run still takes its scratch folder with it
    const stop = (signal: NodeJS.Signals) => {
      child.kill(signal);
      clean();
      process.exit(130);
    };
    process.once("SIGINT", stop);
    process.once("SIGTERM", stop);
    child.on("exit", (code) => {
      clean();
      done(code ?? 1);
    });
  });
}

function usage() {
  console.log(HELP);
  return 1;
}

// Node 20 has WebSocket only behind a flag: start again with it.
if (typeof WebSocket === "undefined" && !process.execArgv.includes("--experimental-websocket")) {
  const child = spawn(process.execPath, ["--experimental-websocket", ...process.argv.slice(1)], { stdio: "inherit" });
  child.on("exit", (code) => process.exit(code ?? 1));
} else start();

function start() {
  const [command, ...argv] = process.argv.slice(2);
  const commands: Record<string, (argv: string[]) => Promise<number> | number> = { run, check, lines: lineCommand, capture, drive, help: () => (console.log(HELP), 0) };
  const go = commands[command ?? ""] ?? usage;
  Promise.resolve(go(argv)).then(
    (code) => process.exit(code),
    (error) => {
      console.error(error instanceof Error ? error.message : error);
      process.exit(1);
    },
  );
}
