// Adapted from Anatomy (MIT License, © 2026 Ryan), an isometric figure kit; the license is LICENSE-anatomy in the folder above.
// A headless Chrome driven over the DevTools protocol, with nothing installed: the checks need only
// Node 20.10+ (for WebSocket) and a Chrome or Chromium on the machine (or CHROME_PATH).
import { spawn, type ChildProcess } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export function chromePath(): string | undefined {
  const candidates = [
    process.env.CHROME_PATH,
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  ].filter((path): path is string => Boolean(path));
  const playwright = join(homedir(), "Library/Caches/ms-playwright");
  if (existsSync(playwright)) {
    for (const dir of readdirSync(playwright).sort().reverse()) {
      for (const sub of ["chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing", "chrome-mac/Chromium.app/Contents/MacOS/Chromium"]) candidates.push(join(playwright, dir, sub));
    }
  }
  const linux = join(homedir(), ".cache/ms-playwright");
  if (existsSync(linux)) for (const dir of readdirSync(linux).sort().reverse()) for (const sub of ["chrome-linux64/chrome", "chrome-linux/chrome"]) candidates.push(join(linux, dir, sub));
  return candidates.find((path) => existsSync(path));
}

function portOf(chrome: ChildProcess): Promise<number> {
  return new Promise((done, fail) => {
    let text = "";
    const clean = () => {
      clearTimeout(timer);
      chrome.stderr?.off("data", data);
      chrome.off("error", error);
      chrome.off("exit", exited);
    };
    const error = (cause: Error) => {
      clean();
      fail(cause);
    };
    const exited = (code: number | null, signal: string | null) => error(new Error(`Chrome exited before startup: ${code ?? signal}`));
    const data = (chunk: Buffer) => {
      text += chunk;
      const match = text.match(/DevTools listening on ws:\/\/[^:]+:(\d+)\//);
      if (match) {
        clean();
        done(Number(match[1]));
      }
    };
    const timer = setTimeout(() => error(new Error("Chrome did not start")), 20000);
    chrome.stderr?.on("data", data);
    chrome.on("error", error);
    chrome.on("exit", exited);
  });
}

export interface PageOptions {
  width?: number;
  height?: number;
  scale?: number;
  reduced?: boolean;
  theme?: "dark" | "light" | null;
  /** A script that runs before the page's own. */
  preload?: string;
}

type Reply = { id?: number; result?: any; error?: { message: string }; method?: string; params?: any };

export interface Page {
  send(method: string, params?: object): Promise<Reply>;
  evaluate<T = unknown>(expression: string): Promise<T>;
  sleep(ms: number): Promise<void>;
  /** Console errors, warnings and uncaught exceptions so far. */
  problems: string[];
  screenshot(out: string, clip: { x: number; y: number; width: number; height: number; scale: number }): Promise<void>;
  close(): void;
}

export const urlOf = (target: string) => (/^https?:|^file:/.test(target) ? target : pathToFileURL(resolve(target)).href);

/** Open `target` (a file or a URL) in a fresh headless Chrome. */
export async function openPage(target: string, options: PageOptions = {}): Promise<Page> {
  if (typeof WebSocket === "undefined") throw new Error("the checks need Node 20.10 or later (WebSocket); on Node 20 run with --experimental-websocket");
  const binary = chromePath();
  if (!binary) throw new Error("No Chrome found. Set CHROME_PATH to a Chrome or Chromium binary.");
  const profile = mkdtempSync(join(tmpdir(), "ps-anatomy-"));
  const chrome = spawn(binary, ["--headless=new", ...(process.platform === "linux" ? ["--no-sandbox"] : []), "--remote-debugging-port=0", `--user-data-dir=${profile}`, "--no-first-run", "--no-default-browser-check", "--hide-scrollbars", "--allow-file-access-from-files", "about:blank"]);
  const close = () => {
    chrome.kill("SIGKILL");
    try {
      rmSync(profile, { recursive: true, force: true });
    } catch {}
  };
  try {
    const port = await portOf(chrome);
    const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: "PUT" })).json();
    const socket = new WebSocket(tab.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map<number, (reply: Reply) => void>();
    const problems: string[] = [];
    socket.onmessage = (message) => {
      const data: Reply = JSON.parse(String(message.data));
      if (data.id && pending.has(data.id)) {
        pending.get(data.id)!(data);
        pending.delete(data.id);
      } else if (data.method === "Runtime.consoleAPICalled" && (data.params.type === "error" || data.params.type === "warning")) {
        problems.push(`console.${data.params.type}: ${data.params.args.map((arg: { value?: unknown; description?: string }) => arg.value ?? arg.description ?? "").join(" ").slice(0, 600)}`);
      } else if (data.method === "Runtime.exceptionThrown") {
        const detail = data.params.exceptionDetails;
        problems.push(`exception: ${detail.exception?.description ?? detail.text}`.slice(0, 600));
      }
    };
    await new Promise((done) => (socket.onopen = done));
    const send = (method: string, params: object = {}) =>
      new Promise<Reply>((done) => {
        const call = ++id;
        pending.set(call, done);
        socket.send(JSON.stringify({ id: call, method, params }));
      });
    const evaluate = async <T>(expression: string): Promise<T> => {
      const reply = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
      if (reply.error) throw new Error(reply.error.message);
      const exception = reply.result?.exceptionDetails;
      if (exception) throw new Error(exception.exception?.description ?? exception.text);
      return reply.result?.result?.value as T;
    };
    const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
    await send("Runtime.enable");
    await send("Page.enable");
    const features = [];
    if (options.reduced) features.push({ name: "prefers-reduced-motion", value: "reduce" });
    if (options.theme) features.push({ name: "prefers-color-scheme", value: options.theme });
    if (features.length) await send("Emulation.setEmulatedMedia", { features });
    // A figure moves (slower) under reduced motion; `reduced` here means the picture at rest, so the
    // page is marked to hold its figures still.
    if (options.reduced) await send("Page.addScriptToEvaluateOnNewDocument", { source: '(() => { const mark = () => !!document.documentElement && (document.documentElement.setAttribute("data-anatomy-still", ""), true); if (!mark()) new MutationObserver((_, o) => { if (mark()) o.disconnect(); }).observe(document, { childList: true }); })();' });
    if (options.preload) await send("Page.addScriptToEvaluateOnNewDocument", { source: options.preload });
    const width = options.width ?? 1440;
    await send("Emulation.setDeviceMetricsOverride", { width, height: options.height ?? 1100, deviceScaleFactor: options.scale ?? 1, mobile: width < 600 });
    const navigation = await send("Page.navigate", { url: urlOf(target) });
    if (navigation.error) throw new Error(`Navigation failed: ${navigation.error.message}`);
    if (navigation.result?.errorText) throw new Error(`Navigation failed: ${navigation.result.errorText}`);
    const screenshot = async (out: string, clip: { x: number; y: number; width: number; height: number; scale: number }) => {
      const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true, clip });
      mkdirSync(dirname(resolve(out)), { recursive: true });
      writeFileSync(out, Buffer.from(shot.result.data, "base64"));
    };
    return {
      send,
      evaluate,
      sleep,
      problems,
      screenshot,
      close: () => {
        socket.close();
        close();
      },
    };
  } catch (error) {
    close();
    throw error;
  }
}
