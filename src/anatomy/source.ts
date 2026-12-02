// The browser scripts as text, for a build that writes them into its own files: the kit (for a figure
// whose page code rebuilds parts as it moves) and the runtime (for a bare preview page). They are the
// package's own compiled files, read beside this one, with their `export` statement taken off so they
// can sit inside another script.
import { readFileSync } from "node:fs";

const strip = (code: string) =>
  code
    .replace(/^\/\/# sourceMappingURL=.*$/m, "")
    .replace(/^export\s*\{[^}]*\};?\s*$/m, "")
    .trimEnd() + "\n";

const read = (file: string) => strip(readFileSync(new URL(`./${file}`, import.meta.url), "utf8"));

/** The kit (`kit.ts`) as a script: every helper as a top-level function. */
export const kitSource = (): string => read("anatomy-kit.js");

/** The runtime as a script that defines `mount(root, scene, hooks)`. */
export const runtimeSource = (): string => read("anatomy-runtime.js");
