// The sources of every plate (ADR 0019): which files of the repository make a plate, what each
// one is (hand-written, derived, dynamic, generic, WASM, Lean4) and why it belongs to the plate,
// all derived from the catalogue, the import graph of the TypeScript, the `use` graph of the Rust,
// the capability registry (public/capabilities.json) and the bytes of the wasm modules. Nothing
// names a file by hand: a plate's sources change when its code does. Pure: the build
// (scripts/lib/vite-sources.mjs) passes the tree in, test/ide-sources.test.ts passes a fixture.
import type { WasmExport } from './wasm-abi';

export const SOURCES_SCHEMA = 'algoglyph.sources/v1';
/** Where the build writes the manifest and the files, relative to the site's base. */
export const MANIFEST_FILE = 'sources/manifest.json';
export const FILES_DIR = 'sources/files';
export const WASM_DIR = 'sources/wasm';
/** One plate's record and its files' records: what the IDE fetches for one plate. */
export const plateFile = (id: string): string => `sources/plates/${id}.json`;
/** The MCP tool files (scripts/lib/vite-mcp-routes.mjs, ADR 0018). */
export const TOOLS_DIR = 'mcp/tools';
/** What writes the files whose provenance is derived by the build itself. */
export const MCP_GENERATOR = 'scripts/lib/vite-mcp-routes.mjs';
export const SOURCES_GENERATOR = 'scripts/lib/vite-sources.mjs';

export type Provenance = 'hand-written' | 'derived' | 'dynamic' | 'generic' | 'wasm' | 'lean4';
export type Lang = 'typescript' | 'rust' | 'rhai' | 'json' | 'markdown' | 'yaml' | 'wat' | 'lean4' | 'shell' | 'text';
export type Role = 'docs' | 'entry' | 'plate' | 'kernel' | 'engine' | 'shared' | 'rhai' | 'rust' | 'wasm-abi'
  | 'mcp-tool' | 'wasm' | 'manifest' | 'test' | 'bench';

export interface SourceFile {
  /** The repository path, or for a file the build writes, its path in the site. */
  path: string;
  /** Where the page fetches it, relative to the site's base. */
  url: string;
  lang: Lang;
  provenance: Provenance;
  role: Role;
  /** How the manifest found the file. */
  why: string;
  /** The script that writes a derived file. */
  generator?: string;
  /** Size and SHA-256 of a repository file's bytes, which the page and the gate check. */
  bytes?: number;
  sha256?: string;
  /** How many plates' sources include the file. */
  plates: number;
}

export interface PlateRecord {
  id: string;
  title: string;
  engine: string;
  /** Keys of `files`, in the order the IDE lists them. */
  files: string[];
  /** The MCP tools that cover the plate's computation, with the reason for each. */
  tools: { name: string; why: string }[];
  /** The file the Docs link renders. */
  docs: string;
  /** The Rhai algorithm the IDE runs, when the plate has one. */
  rhai: string | null;
  /** A Lean 4 proof of the plate, when one exists; null is shown as "no proof yet". */
  lean4: string | null;
}

export interface Manifest {
  schema: typeof SOURCES_SCHEMA;
  revision: string;
  files: Record<string, SourceFile>;
  plates: Record<string, PlateRecord>;
}

/** What the IDE reads for one plate (plateFile): its record and the records of its files. */
export interface PlateSources {
  schema: typeof SOURCES_SCHEMA;
  revision: string;
  plate: PlateRecord;
  files: Record<string, SourceFile>;
}

/** One plate's part of the manifest. */
export function plateSources(m: Manifest, id: string): PlateSources | null {
  const plate = m.plates[id];
  if (!plate) return null;
  return { schema: m.schema, revision: m.revision, plate, files: Object.fromEntries(plate.files.map((f) => [f, m.files[f]])) };
}

/** What the builder reads; the build passes the repository, a test passes a fixture. */
export interface Tree {
  /** A repository file's text, or null when there is none. */
  read(path: string): string | null;
  /** Every file under a directory, repository-relative, recursively. */
  list(dir: string): string[];
}

export interface EntryFacts {
  id: string;
  title: string;
  status: string;
  engine: string;
  capability?: string | null;
}

export interface CapabilityFacts {
  id: string;
  catalogue?: string[];
  cell?: { origin?: { kind?: string; entry?: string; path?: string } };
}

export interface ManifestInput {
  revision: string;
  entries: readonly EntryFacts[];
  /** Entries a sidecar maps to a compiled kernel (the catalogue model's `sidecar`). */
  sidecar: Readonly<Record<string, { adapter: string; kernel: string }>>;
  capabilities: readonly CapabilityFacts[];
  /** The tool files the build emits (their names, `algoglyph_x`). */
  tools: ReadonlySet<string>;
  /** Each wasm module the site ships, by file name, with its exports. */
  wasm: Readonly<Record<string, readonly WasmExport[]>>;
  tree: Tree;
  sha256(text: string): string;
  /** The text of one prefix's exports (src/ide/wasm-abi.ts watListing), passed in to keep this pure. */
  listing(module: string, prefix: string, exports: readonly WasmExport[], declaredIn: readonly string[]): string;
}

export interface Built {
  manifest: Manifest;
  /** Files the build writes beside the repository's: the WASM listings, by site path. */
  written: Record<string, string>;
}

/** An MCP tool's name from its capability id (the MCP server's own rule, src/mcp-routes). */
export const toolName = (capabilityId: string): string => capabilityId.replaceAll('.', '_');

const LANGS: [RegExp, Lang][] = [
  [/\.(ts|mts|js|mjs)$/, 'typescript'], [/\.rs$/, 'rust'], [/\.rhai$/, 'rhai'], [/\.json$/, 'json'],
  [/\.md$/, 'markdown'], [/\.ya?ml$/, 'yaml'], [/\.wat$/, 'wat'], [/\.lean$/, 'lean4'], [/\.(sh|bash|zsh)$/, 'shell'],
];
export const langOf = (path: string): Lang => LANGS.find(([re]) => re.test(path))?.[1] ?? 'text';

/**
 * The generator a file declares in its head ("Derived by `just x`", "generated by y", "do not
 * edit"), or null for a file a person writes. The declaration is the file's own, never a list.
 */
export function declaredGenerator(text: string): string | null {
  const head = text.split('\n').slice(0, 6).join('\n');
  const m = /(?:derived|generated) by\s+`([^`]+)`/i.exec(head) ?? /(?:derived|generated) by\s+([\w./@:-]+)/i.exec(head);
  if (m) return m[1];
  return /do not edit/i.test(head) ? 'a generator its header names' : null;
}

const IMPORT = /(?:^|[;\s])(?:import|export)\s+(?:type\s+)?(?:[\w*${}\s,]+?\s+from\s+)?['"](\.{1,2}\/[^'"]+)['"]|import\(\s*['"](\.{1,2}\/[^'"]+)['"]\s*\)/g;

function join(dir: string, rel: string): string {
  const out = dir.split('/').filter(Boolean);
  for (const part of rel.split('/')) {
    if (part === '..') out.pop();
    else if (part !== '.' && part !== '') out.push(part);
  }
  return out.join('/');
}
const dirOf = (path: string): string => path.split('/').slice(0, -1).join('/');

/** The TypeScript files a module imports, resolved as the bundler does (x, x.ts, x/index.ts). */
export function tsImports(path: string, text: string, tree: Tree): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(IMPORT)) {
    const spec = (m[1] ?? m[2]).split('?')[0];
    const base = join(dirOf(path), spec);
    const hit = [base, `${base}.ts`, `${base}/index.ts`, base.replace(/\.js$/, '.ts')]
      .find((c) => /\.(ts|mts)$/.test(c) && tree.read(c) !== null);
    if (hit && !out.includes(hit)) out.push(hit);
  }
  return out;
}

/** Every TypeScript file reachable from `starts` by relative imports, in the order first seen. */
export function tsClosure(starts: readonly string[], tree: Tree): string[] {
  const seen: string[] = [];
  const queue = starts.filter((s) => tree.read(s) !== null);
  while (queue.length) {
    const f = queue.shift()!;
    if (seen.includes(f)) continue;
    seen.push(f);
    for (const g of tsImports(f, tree.read(f) ?? '', tree)) if (!seen.includes(g)) queue.push(g);
  }
  return seen;
}

/** The source root of the crate a Rust file is in: crates/<name>/src. */
const crateRoot = (path: string): string => path.split('/').slice(0, 3).join('/');

function rustFile(dir: string, segs: readonly string[], tree: Tree): string | null {
  let found: string | null = null;
  let at = dir;
  for (const s of segs) {
    if (!/^[a-z_][a-z0-9_]*$/.test(s) || s === 'self') break;
    at = `${at}/${s}`;
    const hit = [`${at}.rs`, `${at}/mod.rs`].find((c) => tree.read(c) !== null);
    if (!hit) break;
    found = hit;
  }
  return found;
}

/**
 * The Rust files a file uses: `use crate::a::b`, `use super::x` (a sibling file, else the parent
 * module), `use <workspace crate>::m` and, in a `mod.rs`, the sibling files its `mod x;` declares.
 * Tests are never followed; a crate's root (lib.rs) only when it is the start.
 */
export function rustUses(path: string, text: string, tree: Tree): string[] {
  const out = new Set<string>();
  const root = crateRoot(path);
  const here = dirOf(path);
  const isMod = path.endsWith('/mod.rs');
  const parentModule = isMod ? `${dirOf(here)}/mod.rs` : `${here}/mod.rs`;
  const siblingsDir = isMod ? here : here;
  const add = (f: string | null) => { if (f && f !== path && !/\/tests(\.rs|\/)/.test(f) && !f.endsWith('/lib.rs')) out.add(f); };
  for (const m of text.matchAll(/^\s*(?:pub(?:\([^)]*\))?\s+)?use\s+((?:\w+::)*\w+)(?:::\{([^}]*)\})?/gm)) {
    const segs = m[1].split('::').filter(Boolean);
    const names = (m[2] ?? '').split(',').map((s) => s.trim().split(/\s|::/)[0]).filter(Boolean);
    if (segs[0] === 'crate') {
      const f = rustFile(root, segs.slice(1), tree);
      add(f);
      const base = f ? (f.endsWith('/mod.rs') ? dirOf(f) : f.replace(/\.rs$/, '')) : root;
      for (const n of names) add(rustFile(base, [n], tree));
    } else if (segs[0] === 'super') {
      const rest = segs.slice(1);
      const f = rest.length ? rustFile(isMod ? dirOf(here) : here, rest, tree) : null;
      if (f) add(f);
      for (const n of rest.length ? [] : names) {
        const sib = rustFile(siblingsDir, [n], tree);
        add(sib ?? (tree.read(parentModule) !== null ? parentModule : null));
      }
      if (!rest.length && !names.length) add(tree.read(parentModule) !== null ? parentModule : null);
    } else if (/^algoglyph_\w+$/.test(segs[0])) {
      const dir = `crates/${segs[0].replaceAll('_', '-')}/src`;
      const f = rustFile(dir, segs.slice(1), tree);
      add(f);
      for (const n of segs.length === 1 ? names : []) add(rustFile(dir, [n], tree));
    }
  }
  if (isMod) {
    for (const m of text.matchAll(/^\s*(?:pub\s+)?mod\s+([a-z_][a-z0-9_]*)\s*;/gm)) {
      if (m[1] !== 'tests') add(tree.read(`${here}/${m[1]}.rs`) !== null ? `${here}/${m[1]}.rs` : null);
    }
  }
  return [...out];
}

/**
 * The Rust files reachable from `starts` within `depth` steps of `use`, at most `max` of them.
 * Another crate is entered only from a start: past it a step stays in the crate it is in, so the
 * runtime a start uses is listed without every kernel the runtime itself registers.
 */
export function rustClosure(starts: readonly string[], tree: Tree, depth = 2, max = 12): string[] {
  const seen: string[] = [];
  let level = starts.filter((s) => tree.read(s) !== null);
  for (let d = 0; d <= depth && level.length; d++) {
    const next: string[] = [];
    for (const f of level) {
      if (seen.includes(f) || seen.length >= max) continue;
      seen.push(f);
      for (const g of rustUses(f, tree.read(f) ?? '', tree)) {
        if (!seen.includes(g) && (d === 0 || crateRoot(g) === crateRoot(f))) next.push(g);
      }
    }
    level = next;
  }
  return seen;
}

/** The MCP tools that cover each entry's computation, with why: derived from the registry. */
export function toolsByEntry(capabilities: readonly CapabilityFacts[], entries: readonly EntryFacts[]):
  Map<string, { name: string; why: string }[]> {
  const ids = new Set(entries.map((e) => e.id));
  const out = new Map<string, { name: string; why: string }[]>();
  const put = (entry: string, cap: string, why: string) => {
    if (!ids.has(entry)) return;
    const list = out.get(entry) ?? [];
    if (!list.some((t) => t.name === toolName(cap))) list.push({ name: toolName(cap), why });
    out.set(entry, list);
  };
  for (const c of capabilities) {
    for (const e of c.catalogue ?? []) put(e, c.id, `capabilities.json lists ${e} in the catalogue of ${c.id}`);
    const origin = c.cell?.origin;
    if (origin?.entry) put(origin.entry, c.id, `the package ${origin.path ?? c.id} names the entry ${origin.entry} in meta()`);
    const last = c.id.split('.').at(-1)!;
    put(last, c.id, `the capability id ${c.id} names the entry ${last}`);
  }
  for (const e of entries) if (e.capability) put(e.id, e.capability, `the catalogue entry names ${e.capability}`);
  return out;
}

/** The wasm prefixes a set of TypeScript sources calls: ag_<prefix>_* and respond('<prefix>', …). */
export function wasmPrefixes(texts: readonly string[]): string[] {
  const out = new Set<string>();
  for (const t of texts) {
    for (const m of t.matchAll(/\bag_([a-z]+)_[a-z_]+/g)) out.add(m[1]);
    for (const m of t.matchAll(/\b(?:contractVersion|ask|respond)\(\s*'([a-z]+)'/g)) out.add(m[1]);
  }
  return [...out].sort();
}

const own = (path: string, mine: readonly string[]): boolean => mine.some((p) => (p.endsWith('/') ? path.startsWith(p) : path === p));

/** The manifest of every live plate and the files the build writes for it. */
export function buildManifest(input: ManifestInput): Built {
  const { tree } = input;
  const files: Record<string, SourceFile> = {};
  const written: Record<string, string> = {};
  const plates: Record<string, PlateRecord> = {};
  const live = input.entries.filter((e) => e.status === 'live');
  const tools = toolsByEntry(input.capabilities, live);
  const rustFiles = tree.list('crates').filter((f) => f.endsWith('.rs') && !/\/tests?(\.rs|\/)/.test(f));
  const declares = new Map<string, string[]>();
  const declaring = (prefix: string): string[] => {
    if (!declares.has(prefix)) {
      const re = new RegExp(`fn\\s+ag_${prefix}_\\w+\\s*\\(`);
      declares.set(prefix, rustFiles.filter((f) => re.test(tree.read(f) ?? '')));
    }
    return declares.get(prefix)!;
  };
  const lean = tree.list('.').filter((f) => f.endsWith('.lean'));

  const repoFile = (path: string, provenance: Provenance, role: Role, why: string): string => {
    if (!files[path]) {
      const text = tree.read(path) ?? '';
      const gen = declaredGenerator(text);
      files[path] = {
        path, url: `${FILES_DIR}/${path}`, lang: langOf(path),
        provenance: gen ? 'derived' : provenance, role, why,
        ...(gen ? { generator: gen } : {}),
        bytes: new TextEncoder().encode(text).length, sha256: input.sha256(text), plates: 0,
      };
    }
    return path;
  };

  for (const e of live) {
    const list: string[] = [];
    const push = (k: string) => { if (!list.includes(k)) list.push(k); };
    const back = input.sidecar[e.id];
    const localKernel = `algorithms/${e.id}/plate/${e.engine}.ts`;
    const kernelFile = ['array', 'string', 'signal'].includes(e.engine) && tree.read(localKernel) !== null
      ? localKernel : `src/kernels/${e.engine}/${e.id}.ts`;
    // the algorithm's own folder (ADR 0021) first, then where its parts lived before it
    const folder = `algorithms/${e.id}`;
    const folderReadme = tree.read(`${folder}/README.md`);
    const entryFile = folderReadme !== null && !folderReadme.replace(/^---\r?\n/, '').startsWith('# Derived by')
      ? `${folder}/README.md` : `catalogue/entries/${e.id}.md`;
    const plateDir = tree.list(`${folder}/plate`).length ? `${folder}/plate` : `src/plates/${e.id}`;
    const mine = [`src/plates/${e.id}/`, kernelFile, `${folder}/`, `catalogue/entries/${e.id}.md`];
    if (back) mine.push(`crates/algoglyph-kernels/src/sorting/algorithms/${back.kernel.replaceAll('-', '_')}.rs`);

    // the Rhai package whose meta() names this entry
    const pkg = input.capabilities.find((c) => c.cell?.origin?.kind === 'rhai' && c.cell.origin.entry === e.id)?.cell?.origin;
    const rhaiPath = pkg?.path && tree.read(pkg.path) !== null ? pkg.path : null;
    const readme = rhaiPath ? `${dirOf(rhaiPath)}/README.md` : null;
    const docs = readme && tree.read(readme) !== null
      ? repoFile(readme, 'hand-written', 'docs', 'the README beside the plate\'s Rhai package')
      : repoFile(entryFile, 'hand-written', 'docs', 'the plate\'s catalogue entry');
    push(docs);
    // the package's bilingual documents (scripts/i18n.mjs, rule project.bilingual-algorithm-docs):
    // each locale's derived page and the authored file it is rendered from, found by path
    for (const f of rhaiPath ? tree.list(`${dirOf(rhaiPath)}/i18n`).filter((x) => /\/i18n\/(README\.)?[a-z]{2}\.md$/.test(x)).sort() : []) {
      const loc = /([a-z]{2})\.md$/.exec(f)![1];
      push(repoFile(f, 'hand-written', 'docs', f.includes('/README.')
        ? `the ${loc} documentation, rendered from the package's locale-neutral model`
        : `the ${loc} text the bilingual documentation is rendered from`));
    }
    push(repoFile(entryFile, 'hand-written', 'entry', 'the plate\'s catalogue entry'));
    if (rhaiPath) push(repoFile(rhaiPath, 'hand-written', 'rhai', `the Rhai package capabilities.json records for ${e.id}`));

    // the TypeScript: the plate's own directory, else the kernel the engine plays, the adapter a
    // sidecar names, and the engine; then everything they import
    const starts: string[] = [];
    if (e.engine === 'custom') starts.push(...tree.list(plateDir).filter((f) => /\.ts$/.test(f) && !/\.test\.ts$/.test(f)).sort((a, b) => (a.endsWith('/plate.ts') ? -1 : b.endsWith('/plate.ts') ? 1 : a.localeCompare(b))));
    else {
      if (tree.read(kernelFile) !== null) starts.push(kernelFile);
      if (back) starts.push(`src/kernels/${back.adapter}/index.ts`);
      starts.push(`src/engines/${e.engine}/index.ts`);
    }
    const ts = tsClosure(starts, tree);
    for (const f of ts) {
      const role: Role = own(f, mine) ? (f === kernelFile ? 'kernel' : 'plate') : f.startsWith('src/engines/') ? 'engine' : 'shared';
      const why = starts.includes(f)
        ? (e.engine === 'custom' ? `the plate's own directory, ${plateDir}` : f === kernelFile ? `the ${e.engine} engine plays this kernel (catalogue engine: ${e.engine})`
          : f.startsWith('src/engines/') ? `the catalogue entry's engine, ${e.engine}` : `${back ? 'the sidecar maps the entry to this adapter' : 'a start of the plate'}`)
        : `imported by the plate's code`;
      push(repoFile(f, own(f, mine) ? 'hand-written' : 'generic', role, why));
    }

    // the Rust: the compiled kernel a sidecar names, and every file that declares the wasm
    // functions the TypeScript calls, with what those files use
    const rust: string[] = [];
    if (back) {
      const k = `crates/algoglyph-kernels/src/sorting/algorithms/${back.kernel.replaceAll('-', '_')}.rs`;
      if (tree.read(k) !== null) rust.push(k);
    }
    const texts = ts.map((f) => tree.read(f) ?? '');
    const prefixes = wasmPrefixes(texts);
    if (rhaiPath && !prefixes.includes('lab')) prefixes.push('lab');
    const abiFiles: string[] = [];
    for (const p of prefixes) for (const f of declaring(p)) if (!abiFiles.includes(f)) abiFiles.push(f);
    for (const f of rust) push(repoFile(f, 'hand-written', 'rust', `the compiled kernel ${back?.kernel} the sorting sidecar maps the entry to`));
    for (const f of rustClosure(abiFiles, tree)) {
      const declaresAbi = abiFiles.includes(f);
      push(repoFile(f, own(f, mine) ? 'hand-written' : 'generic', declaresAbi ? 'wasm-abi' : 'rust',
        declaresAbi ? `declares the wasm functions the plate calls (ag_${prefixes.filter((p) => declaring(p).includes(f)).join('_*, ag_')}_*)` : 'used by the Rust that declares the plate\'s wasm functions'));
    }

    // WASM: each prefix's exports, read from the bytes of the module that exports them
    for (const p of prefixes) {
      const module = Object.keys(input.wasm).find((m) => input.wasm[m].some((x) => x.name.startsWith(`ag_${p}_`)));
      if (!module) continue;
      const path = `${WASM_DIR}/${module.replace(/\.wasm$/, '')}.${p}.wat`;
      if (!written[path]) {
        written[path] = input.listing(module, p, input.wasm[module], declaring(p));
        files[path] = {
          path, url: path, lang: 'wat', provenance: 'wasm', role: 'wasm', generator: SOURCES_GENERATOR,
          why: p === 'lab' && rhaiPath && !wasmPrefixes(texts).includes('lab')
            ? `the module that runs the plate's Rhai package in the browser (${module})`
            : `the plate's code calls ag_${p}_* in ${module}`,
          bytes: new TextEncoder().encode(written[path]).length, sha256: input.sha256(written[path]), plates: 0,
        };
      }
      push(path);
    }

    // MCP: the tool file of every tool that covers the plate, as the build writes it
    const covered = (tools.get(e.id) ?? []).filter((t) => input.tools.has(t.name));
    for (const t of covered) {
      const path = `${TOOLS_DIR}/${t.name}.json`;
      files[path] ??= { path, url: path, lang: 'json', provenance: 'derived', role: 'mcp-tool', generator: MCP_GENERATOR, why: t.why, plates: 0 };
      push(path);
    }

    const proof = lean.find((f) => f.split('/').some((s) => s === e.id || s === `${e.id}.lean`)) ?? null;
    if (proof) push(repoFile(proof, 'lean4', 'docs', 'a Lean 4 file named for the plate'));

    // every other part of the algorithm's folder: its manifest, tests and benchmarks
    for (const f of tree.list(folder).sort()) {
      if (list.includes(f)) continue;
      const part = f.slice(folder.length + 1);
      const role: Role = part === 'algorithm.toml' ? 'manifest' : part.startsWith('tests/') ? 'test' : part.startsWith('benches/') ? 'bench'
        : part.startsWith('plate/') ? 'plate' : part.startsWith('rust/') ? 'rust' : 'docs';
      push(repoFile(f, 'hand-written', role, `a part of the algorithm's folder, ${folder} (ADR 0021)`));
    }

    for (const k of list) files[k].plates++;
    plates[e.id] = { id: e.id, title: e.title, engine: e.engine, files: list, tools: covered, docs, rhai: rhaiPath, lean4: proof };
  }
  return { manifest: { schema: SOURCES_SCHEMA, revision: input.revision, files, plates }, written };
}
