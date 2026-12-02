// Codegen: component sources -> capability manifest (the component half of the
// self-describing layer; the icon half is generate-icons.mjs).
//
// Reads the public component exports (src/react/index.ts + src/react/arrow/index.ts)
// with the TypeScript compiler API and emits, for every exported component:
//   - data-slot         the stable runtime identifier already in the JSX
//   - variant axes       string-literal-union props (cva `variant`/`size` AND
//                        inline unions like `variant?: 'line' | 'segmented'`),
//                        with their options + cva defaultVariants
//   - own props          props DECLARED IN THIS PACKAGE (asChild, min/max, the
//                        arrow control props, …) with type + JSDoc. Inherited
//                        DOM / Radix passthrough props are NOT listed one by one
//                        — they're summarized as `forwardsTo` instead.
//   - forwardsTo         the intrinsic element / Radix primitive the component
//                        spreads its remaining props onto
//   - module / group     so a generator can see compound composition (Card →
//                        CardHeader → CardTitle …) from shared modules + slots
//
// The TypeScript SOURCE is the source of truth; this output is never hand-edited.
// Run `npm run components:generate` after adding or changing a component (the
// build does this automatically). See docs/COMPONENT-MANIFEST.md.
//
// Zero new dependencies: uses the `typescript` devDependency, mirroring how
// generate-icons.mjs uses only node:fs.
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative } from 'node:path';
import ts from 'typescript';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const srcRoot = join(root, 'src');

// Public entry points -> the subpath consumers import from.
const ENTRIES = [
  { file: join(root, 'src/react/index.ts'), subpath: 'plantasia.space-design/react' },
  { file: join(root, 'src/react/arrow/index.ts'), subpath: 'plantasia.space-design/react/arrow' },
  { file: join(root, 'src/react/module-components/index.ts'), subpath: 'plantasia.space-design/react/module-components' },
  { file: join(root, 'src/react/timeline/index.ts'), subpath: 'plantasia.space-design/react/timeline' },
  { file: join(root, 'src/react/dna/index.ts'), subpath: 'plantasia.space-design/react/dna' },
  { file: join(root, 'src/react/anatomy/index.ts'), subpath: 'plantasia.space-design/react/anatomy' },
];

// ── TS program ───────────────────────────────────────────────────────────────
const configPath = ts.findConfigFile(root, ts.sys.fileExists, 'tsconfig.json');
const { config } = ts.readConfigFile(configPath, ts.sys.readFile);
const parsed = ts.parseJsonConfigFileContent(config, ts.sys, root);
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, noEmit: true });
const checker = program.getTypeChecker();

const rel = (f) => relative(srcRoot, f).split('\\').join('/');
const inNodeModules = (f) => f.includes('/node_modules/');
const stripComment = (raw) =>
  raw
    .replace(/^\/\*\*?/, '')
    .replace(/\*\/$/, '')
    .replace(/^\s*\/\/+/gm, '')
    .replace(/^\s*\*?/gm, '')
    .trim();

// Leading block/line comment immediately above a declaration -> description.
function leadingDoc(decl) {
  const sf = decl.getSourceFile();
  const full = sf.getFullText();
  const ranges = ts.getLeadingCommentRanges(full, decl.getFullStart()) || [];
  if (!ranges.length) return '';
  const r = ranges[ranges.length - 1];
  return stripComment(full.slice(r.pos, r.end)).split('\n').map((l) => l.trim()).filter(Boolean).join(' ');
}

// ── cva defaultVariants harvest (cvaConstName -> { axis: defaultOption }) ──────
const cvaDefaults = new Map();
for (const sf of program.getSourceFiles()) {
  if (inNodeModules(sf.fileName)) continue;
  ts.forEachChild(sf, function walk(node) {
    if (
      ts.isVariableDeclaration(node) &&
      node.initializer &&
      ts.isCallExpression(node.initializer) &&
      ts.isIdentifier(node.initializer.expression) &&
      node.initializer.expression.text === 'cva' &&
      ts.isIdentifier(node.name)
    ) {
      const cfg = node.initializer.arguments[1];
      if (cfg && ts.isObjectLiteralExpression(cfg)) {
        const dv = cfg.properties.find(
          (p) => ts.isPropertyAssignment(p) && p.name.getText() === 'defaultVariants'
        );
        if (dv && ts.isPropertyAssignment(dv) && ts.isObjectLiteralExpression(dv.initializer)) {
          const map = {};
          for (const p of dv.initializer.properties) {
            if (ts.isPropertyAssignment(p) && ts.isStringLiteralLike(p.initializer)) {
              map[p.name.getText().replace(/['"]/g, '')] = p.initializer.text;
            }
          }
          cvaDefaults.set(node.name.text, map);
        }
      }
    }
    ts.forEachChild(node, walk);
  });
}

// ── prop extraction ───────────────────────────────────────────────────────────
const NULLISH = ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void;

function describeType(type) {
  const members = type.isUnion() ? type.types : [type];
  const nonNullish = members.filter((t) => !(t.flags & NULLISH));
  // String-literal union (ignoring the optional `| undefined`) -> variant axis.
  const literals = nonNullish.filter((t) => t.isStringLiteral());
  if (literals.length >= 2 && literals.length === nonNullish.length) {
    return { kind: 'enum', options: literals.map((t) => t.value) };
  }
  // Classify on the non-nullish type so optional booleans/numbers stay clean.
  const s =
    nonNullish.length === 1
      ? checker.typeToString(nonNullish[0])
      : checker.typeToString(type).replace(/\s*\|\s*undefined/g, '').replace(/\s*\|\s*null/g, '').trim();
  if (s === 'boolean') return { kind: 'boolean' };
  if (s === 'number') return { kind: 'number' };
  if (s === 'string') return { kind: 'string' };
  return { kind: 'other', type: s };
}

/**
 * A union of prop shapes (a component with modes) only exposes the props every member shares, which
 * would drop each mode's own props from the manifest. The shared ones stay exactly as the union reads
 * them; a prop only some members declare is added after them, optional — no single mode is the whole
 * contract, so the union as a whole never requires it.
 */
function propsOf(paramType) {
  const shared = paramType.getProperties().map((sym) => ({ sym, optional: false }));
  if (!paramType.isUnion()) return shared;
  const seen = new Set(shared.map(({ sym }) => sym.getName()));
  const modeOnly = [];
  for (const member of paramType.types) {
    for (const sym of member.getProperties()) {
      if (seen.has(sym.getName())) continue;
      seen.add(sym.getName());
      modeOnly.push({ sym, optional: true });
    }
  }
  return [...shared, ...modeOnly];
}

function extractProps(componentDecl, paramType) {
  const own = [];
  const variants = [];
  for (const { sym, optional: optionalInUnion } of propsOf(paramType)) {
    const decls = sym.declarations || [];
    // Inherited DOM / Radix passthrough — summarized by forwardsTo, not listed.
    if (decls.length && decls.every((d) => inNodeModules(d.getSourceFile().fileName))) continue;
    const loc = decls[0] || componentDecl;
    const t = checker.getTypeOfSymbolAtLocation(sym, loc);
    const desc = describeType(t);
    const optional = optionalInUnion || !!(sym.flags & ts.SymbolFlags.Optional);
    const doc = ts.displayPartsToString(sym.getDocumentationComment(checker)).replace(/\s+/g, ' ').trim();
    const name = sym.getName();
    if (desc.kind === 'enum') {
      variants.push({ name, options: desc.options, optional, ...(doc ? { doc } : {}) });
    } else {
      const entry = { name, ...desc, optional };
      if (doc) entry.doc = doc;
      own.push(entry);
    }
  }
  return { own, variants };
}

// Best-effort: what does the component spread its remaining props onto?
function forwardsTo(componentDecl) {
  const param = componentDecl.parameters?.[0];
  const text = param?.type?.getText?.() || '';
  const intrinsic = text.match(/ComponentProps<\s*["']([a-z][\w-]*)["']/);
  if (intrinsic) return { target: intrinsic[1], kind: 'element' };
  const primitive = text.match(/ComponentProps<\s*typeof\s+([A-Za-z0-9_]+)\.(\w+)/);
  if (primitive) {
    const ns = primitive[1];
    const sf = componentDecl.getSourceFile();
    let mod = null;
    sf.forEachChild((n) => {
      if (
        ts.isImportDeclaration(n) &&
        n.importClause?.namedBindings &&
        ts.isNamespaceImport(n.importClause.namedBindings) &&
        n.importClause.namedBindings.name.text === ns
      ) {
        mod = n.moduleSpecifier.getText().replace(/['"]/g, '');
      }
    });
    return { target: `${ns}.${primitive[2]}`, kind: 'primitive', ...(mod ? { module: mod } : {}) };
  }
  const html = text.match(/HTMLAttributes<\s*HTML(\w+?)Element/);
  if (html) return { target: html[1].toLowerCase() || 'element', kind: 'element' };
  return null;
}

function findSlot(decl) {
  const m = decl.getText().match(/data-slot=["']([^"']+)["']/);
  return m ? m[1] : null;
}

// Unwraps `forwardRef(fn)` / `React.forwardRef(fn)` / `memo(fn)` (and nested
// combinations like `memo(forwardRef(fn))`) down to the inner render function,
// so `const X = forwardRef(...)` components are picked up — not just bare
// function declarations / arrow assignments. Their props type lives in the HOC's
// type argument rather than on the (destructured, unannotated) param, which the
// main loop already recovers from the export's call signature.
function unwrapHoc(expr) {
  let e = expr;
  while (e && ts.isCallExpression(e)) {
    const callee = e.expression;
    const name = ts.isPropertyAccessExpression(callee)
      ? callee.name.text
      : ts.isIdentifier(callee)
        ? callee.text
        : '';
    if (name !== 'forwardRef' && name !== 'memo') break;
    const arg = e.arguments[0];
    if (arg && (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg))) return arg;
    e = arg; // e.g. memo(forwardRef(fn)) — recurse into the inner call
  }
  return null;
}

// A component = exported, Capitalized, function-like. Skips `*Variants` cva fns,
// `use*` hooks, and type-only exports (which have no function value declaration).
function componentDecl(symbol) {
  const aliased = symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol;
  for (const d of aliased.getDeclarations() || []) {
    if (ts.isFunctionDeclaration(d)) return d;
    if (ts.isVariableDeclaration(d) && d.initializer) {
      if (ts.isArrowFunction(d.initializer) || ts.isFunctionExpression(d.initializer)) return d.initializer;
      const inner = unwrapHoc(d.initializer);
      if (inner) return inner;
    }
  }
  return null;
}

// ── collect exports per entry ─────────────────────────────────────────────────
const components = {};
const groups = {};

for (const { file, subpath } of ENTRIES) {
  const sf = program.getSourceFile(file);
  if (!sf) {
    console.warn(`[components] entry not found: ${file}`);
    continue;
  }
  const moduleSym = checker.getSymbolAtLocation(sf);
  if (!moduleSym) continue;
  for (const exp of checker.getExportsOfModule(moduleSym)) {
    const name = exp.getName();
    if (!/^[A-Z]/.test(name)) continue; // components are PascalCase
    const decl = componentDecl(exp);
    if (!decl) continue; // type-only / non-function export
    const sigParam = decl.parameters?.[0];
    if (!sigParam) continue;
    // Params are destructured object patterns, so the symbol route gives the
    // function type, not the props type. Resolve the annotation node directly
    // (flattens the `Omit<…> & VariantProps<…> & { … }` intersection); fall
    // back to the call-signature parameter type for unannotated params.
    let paramType;
    if (sigParam.type) {
      paramType = checker.getTypeFromTypeNode(sigParam.type);
    } else {
      const fnType = checker.getTypeOfSymbolAtLocation(
        exp.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exp) : exp,
        decl
      );
      const sig = fnType.getCallSignatures()[0];
      const p = sig?.getParameters()?.[0];
      if (!p) continue;
      paramType = checker.getTypeOfSymbolAtLocation(p, decl);
    }
    const moduleFile = rel(decl.getSourceFile().fileName);
    const { own, variants } = extractProps(decl, paramType);

    // Attach cva defaultVariants for any cva referenced in the props type text.
    const paramText = sigParam.type?.getText?.() || '';
    for (const [cvaName, defaults] of cvaDefaults) {
      if (paramText.includes(`typeof ${cvaName}`)) {
        for (const v of variants) if (defaults[v.name] != null) v.default = defaults[v.name];
      }
    }

    components[name] = {
      name,
      subpath,
      module: moduleFile,
      slot: findSlot(decl),
      description: leadingDoc(decl) || undefined,
      variants: variants.length ? variants : undefined,
      props: own.length ? own : undefined,
      forwardsTo: forwardsTo(decl) || undefined,
    };
    (groups[moduleFile] ||= []).push(name);
  }
}

// Compound groups: only modules that export more than one component.
const compoundGroups = {};
for (const [mod, names] of Object.entries(groups)) {
  if (names.length > 1) compoundGroups[mod] = names.sort();
}

// ── emit ───────────────────────────────────────────────────────────────────────
const sortedNames = Object.keys(components).sort();
const sortedComponents = {};
for (const n of sortedNames) {
  // drop undefined keys for a clean manifest
  sortedComponents[n] = JSON.parse(JSON.stringify(components[n]));
}

// Date stamp: this is a plain node script (not a workflow), so Date is allowed.
// The stamp says when the manifest last CHANGED: when everything but the date
// matches the committed file, the committed date stays. Otherwise every build
// rewrites the file and `--check` fails on any day after the last commit.
const today = new Date().toISOString().slice(0, 10);
const jsonOut = join(srcRoot, 'react/components.generated.json');

const manifest = {
  version: today,
  conventions: {
    model:
      'Generated from the TypeScript component sources (the source of truth). `slot` is the data-slot attribute. `variants` are string-literal-union props (cva variant/size + inline unions) with their options and cva default. `props` are package-OWNED props only — inherited DOM/Radix props are summarized by `forwardsTo`, not listed. `compoundGroups` lists modules that export more than one component (the composition families).',
    regenerate: 'npm run components:generate (run automatically by npm run build). Never hand-edit the generated files.',
  },
  components: sortedComponents,
  compoundGroups,
};
try {
  const committed = JSON.parse(readFileSync(jsonOut, 'utf8'));
  if (
    typeof committed.version === 'string' &&
    JSON.stringify({ ...committed, version: today }) === JSON.stringify(manifest)
  ) {
    manifest.version = committed.version;
  }
} catch {
  // No committed manifest yet (or unreadable): stamp today.
}

// --check: fail (exit 1) if the committed output is stale, instead of writing.
// Used by `npm run components:check` so CI catches a forgotten regenerate
// without depending on git.
const CHECK = process.argv.includes('--check');
function emit(path, content) {
  if (CHECK) {
    let existing = '';
    try {
      existing = readFileSync(path, 'utf8');
    } catch {
      existing = '\0missing';
    }
    if (existing !== content) {
      console.error(
        `[components] STALE: ${rel(path)} is out of date. Run \`npm run components:generate\` and commit.`
      );
      process.exitCode = 1;
    }
    return;
  }
  writeFileSync(path, content);
}

emit(jsonOut, JSON.stringify(manifest, null, 2) + '\n');

const tsOut = join(srcRoot, 'react/components.generated.ts');
const tsBody = `// AUTO-GENERATED by scripts/generate-components.mjs — do not edit by hand.
// Source of truth: the TypeScript component sources. Regenerate with
// \`npm run components:generate\` after adding or changing a component.
// See docs/COMPONENT-MANIFEST.md.

export type ComponentName =
${sortedNames.map((n) => `  | ${JSON.stringify(n)}`).join('\n')};

export interface ComponentVariant {
  name: string;
  options: string[];
  optional: boolean;
  default?: string;
  doc?: string;
}

export interface ComponentProp {
  name: string;
  kind: 'boolean' | 'number' | 'string' | 'other';
  type?: string;
  optional: boolean;
  doc?: string;
}

export interface ComponentForwardsTo {
  target: string;
  kind: 'element' | 'primitive';
  module?: string;
}

export interface ComponentMeta {
  name: ComponentName;
  subpath: string;
  module: string;
  slot: string | null;
  description?: string;
  variants?: ComponentVariant[];
  props?: ComponentProp[];
  forwardsTo?: ComponentForwardsTo;
}

export interface ComponentManifest {
  version: string;
  conventions: Record<string, string>;
  components: Record<ComponentName, ComponentMeta>;
  compoundGroups: Record<string, ComponentName[]>;
}

export const COMPONENT_NAMES = ${JSON.stringify(sortedNames)} as const satisfies readonly ComponentName[];

export const componentManifest = ${JSON.stringify(manifest, null, 2)} as unknown as ComponentManifest;
`;
emit(tsOut, tsBody);

if (!CHECK) {
  console.log(
    `[components] wrote ${sortedNames.length} components -> ${rel(jsonOut)} + ${rel(tsOut)} ` +
      `(${Object.keys(compoundGroups).length} compound families)`
  );
} else if (!process.exitCode) {
  console.log(`[components] up to date (${sortedNames.length} components)`);
}
