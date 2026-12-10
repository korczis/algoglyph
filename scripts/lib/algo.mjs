// The algorithm folders' tooling (ADR 0021, rule project.algorithm-folder): derive each folder's
// manifest, check every folder against catalogue/schema/algorithm.yaml, keep the ratchet of the
// live algorithms not yet in their folders, scaffold a folder and move an algorithm's scattered
// files into it. scripts/algo.mjs is the command line (`just algo ...`); this module is pure
// except where a function's name says it writes or runs git.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, relative } from 'node:path';
import { parse as parseYaml, stringify as stringifyYaml } from 'yaml';
import { stringifyToml } from '../../src/core/toml.ts';
import { loadCatalogue, splitFrontMatter } from './catalogue.mjs';
import {
  ALGORITHMS, DERIVED_README, filesUnder, folderIds, isEntryReadme, loadFolderSchema, partsOf,
  REGION_BEGIN, REGION_END,
} from './folders.mjs';
import { check, fieldPaths } from './schema.mjs';

export const MANIFEST = 'algorithm.toml';
export const BASELINE = 'config/algorithm-folders-baseline.txt';
export const MANIFEST_HEADER = '# Derived by `just algo sync` from README.md, public/capabilities.json and this folder\'s tree\n'
  + '# (ADR 0021): edit those, never this file. Schema: catalogue/schema/algorithm.yaml.';
const CAPABILITIES = 'public/capabilities.json';

// ---- context ------------------------------------------------------------------------------

/**
 * What every check reads once: the folder schema, the catalogue (entries with status, engine and
 * file; the sidecar map), the capability manifest and the ids of every entry.
 */
export function loadContext(root) {
  const schema = loadFolderSchema(root);
  const { model, errors } = loadCatalogue(root);
  const capsFile = join(root, CAPABILITIES);
  const capabilities = existsSync(capsFile) ? JSON.parse(readFileSync(capsFile, 'utf8')).capabilities : [];
  return { root, schema, model, catalogueErrors: errors, capabilities, ids: new Set(model.entries.map((e) => e.id)) };
}

/** The capability that computes an entry: a Rhai package naming it, or a Rust one listing it. */
export function capabilityOf(id, capabilities) {
  return capabilities.find((c) => c.cell?.origin?.kind === 'rhai' && c.cell.origin.entry === id)
    ?? capabilities.find((c) => (c.catalogue ?? []).includes(id)) ?? null;
}

// ---- the flow block, inferred from the contract ---------------------------------------------

const words = (k) => k.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
/** A schema's type; a nullable result leaf ({"type": ["integer", "null"]}) reads as its non-null type. */
const typeOf = (s) => (Array.isArray(s?.type) ? s.type.find((t) => t !== 'null') : s?.type);
const numeric = (s) => typeOf(s) === 'integer' || typeOf(s) === 'number';
/** A port id the flow accepts (src/flow/graph.ts: a letter, then letters and digits, at most 16). */
const portId = (k) => k.replace(/[^a-z0-9]/g, '').slice(0, 16);
const port = (k, rest) => ({ id: portId(k), ...(portId(k) !== k ? { from: k } : {}), ...rest });
const describe = (s) => (s?.type === 'array' ? `a list of ${s.items?.type ?? 'values'}` : s?.type ?? 'a value');

/**
 * The flow block of a capability: typed ports and parameters, or the reason it is none. A list
 * of numbers is a series port (unconnected, the reference value is sent); a bounded number, a
 * boolean or a choice is a parameter; a required field of any other shape (a graph, a string, a
 * grid) has no flow type yet, so the capability is not a block. Every numeric scalar of the
 * result is one readouts port; every list of numbers a series port. Packages name no units, so
 * every port carries the unit 1.
 */
export function inferFlow(cap) {
  if (!cap) return { block: false, reason: 'no capability computes it' };
  const props = cap.input_schema?.properties ?? {};
  const required = new Set(cap.input_schema?.required ?? []);
  const card = new Map((cap.cell?.params ?? []).map((p) => [p.path, p]));
  const inputs = [];
  const params = [];
  for (const [k, s] of Object.entries(props)) {
    const p = card.get(k) ?? {};
    const label = p.label ?? words(k);
    const min = p.min ?? s.minimum;
    const max = p.max ?? s.maximum;
    if (s.type === 'array' && numeric(s.items)) {
      inputs.push(port(k, { label, kind: 'series', unit: '1', index: '1', required: false }));
    } else if (numeric(s) && Number.isFinite(min) && Number.isFinite(max)) {
      const step = p.step ?? (s.type === 'integer' ? 1 : (max - min) / 1000);
      params.push({ key: k, label, kind: 'range', min, max, step, value: p.default ?? min });
    } else if (s.type === 'boolean') {
      params.push({ key: k, label, kind: 'toggle', value: p.default ?? false });
    } else if (Array.isArray(p.options ?? s.enum)) {
      const options = (p.options ?? s.enum).map(String);
      params.push({ key: k, label, kind: 'select', options, value: String(p.default ?? options[0]) });
    } else if (required.has(k)) {
      return { block: false, reason: `the request field ${k} (${describe(s)}) has no flow port or parameter yet` };
    }
  }
  const out = cap.output_schema?.properties ?? {};
  const scalars = Object.keys(out).filter((k) => numeric(out[k]));
  const outputs = [
    ...(scalars.length ? [{ id: 'readouts', label: 'Readouts', kind: 'record', fields: scalars }] : []),
    ...Object.keys(out).filter((k) => out[k].type === 'array' && numeric(out[k].items))
      .map((k) => port(k, { label: words(k), kind: 'series', unit: '1', index: '1' })),
  ];
  if (!outputs.length) return { block: false, reason: 'the result has no numeric field for a port' };
  return { block: true, inputs, outputs, params };
}

// ---- the manifest -------------------------------------------------------------------------

/** The README's front matter (the entry), or null when the folder has no entry README. */
export function readEntry(root, id) {
  const file = join(root, ALGORITHMS, id, 'README.md');
  if (!existsSync(file)) return null;
  const text = readFileSync(file, 'utf8');
  if (!isEntryReadme(text)) return null;
  const split = splitFrontMatter(text);
  return split ? parseYaml(split.head) ?? {} : null;
}

/** The capability block of the manifest: the contract as public/capabilities.json records it. */
function capabilityBlock(cap) {
  const o = cap.cell?.origin ?? {};
  return {
    id: cap.id,
    tool: cap.id.replaceAll('.', '_'),
    contract_version: cap.contract_version,
    kind: o.kind === 'rhai' ? 'rhai' : 'rust',
    source: o.path,
    digest: o.digest,
    contract_digest: cap.cell?.contract_digest,
    check: o.check,
    params: cap.cell?.params ?? [],
    views: cap.cell?.views ?? [],
  };
}

/** The manifest object of a folder, derived; null when its README holds no entry. */
export function deriveManifest(ctx, id) {
  const fm = readEntry(ctx.root, id);
  if (!fm) return null;
  const cap = capabilityOf(id, ctx.capabilities);
  return {
    schema: 'algoglyph.algorithm/v1',
    id,
    title: fm.title,
    status: fm.status,
    engine: fm.engine,
    taxonomy: fm.taxonomy,
    // the manifest is a part the moment it is written: it describes the folder that holds it
    parts: { ...partsOf(ctx.root, id, ctx.schema), manifest: true },
    flow: inferFlow(cap),
    ...(cap ? { capability: capabilityBlock(cap) } : {}),
  };
}

export const manifestText = (m) => stringifyToml(m, MANIFEST_HEADER);

/** Schema errors of a manifest object, each with its field path. */
export function manifestErrors(ctx, m) {
  const errors = [];
  check(m, { type: 'map', fields: ctx.schema.fields }, '', errors, []);
  return errors;
}

// ---- conformance --------------------------------------------------------------------------

/** Whether `path` is what template `t` names for id `x` (`*` one or more characters). */
function namesFor(t, x, path) {
  const [head, tail = null] = t.replaceAll('{id}', x).split('*');
  return tail === null ? path === head : path.startsWith(head) && path.endsWith(tail) && path.length > head.length + tail.length;
}

/**
 * The files a part owns by what they import (`owned_by_imports` in the schema), by owner id: a
 * file under `under` (not under `except`) whose relative imports name the code of exactly one
 * algorithm (a legacy path of an implementation part, or its folder), at least once its legacy
 * directory, which migrate moves, and which quotes no other catalogue id as a string. A file a
 * legacy template already names for some id is that id's, never inferred. Read once per context
 * and part.
 */
function ownedByImports(ctx, part, spec) {
  ctx.owned ??= {};
  if (ctx.owned[part]) return ctx.owned[part];
  const { under, except = [] } = spec.owned_by_imports;
  const code = Object.values(ctx.schema.parts).filter((s) => s.implementation).flatMap((s) => s.legacy ?? [])
    .filter((t) => t.includes('{id}') && !t.includes('{kernel}'))
    .map((t) => ({ dir: t.endsWith('/'), re: new RegExp(`^${escape(t.replace(/\.ts$/, '')).replace('\\{id\\}', '([^/]+?)').replaceAll('\\{engine\\}', '[^/]+')}${t.endsWith('/') ? '' : '(?:\\.ts)?$'}`) }));
  code.push({ dir: false, re: new RegExp(`^${escape(ALGORITHMS)}/([^/]+)/`) });
  const owned = new Map();
  for (const rel of filesUnder(join(ctx.root, under))) {
    const file = posix.join(under, rel);
    if (!file.endsWith(spec.suffix ?? '') || except.some((e) => file.startsWith(e))) continue;
    if ((spec.legacy ?? []).some((t) => [...ctx.ids].some((x) => namesFor(t, x, file)))) continue;
    const owners = new Set();
    const fromDir = new Set();
    const text = readFileSync(join(ctx.root, file), 'utf8');
    for (const re of SPECIFIERS) {
      for (const [, , s] of text.matchAll(re)) {
        if (s.includes('*')) continue;
        const target = posix.normalize(posix.join(posix.dirname(file), s.replace(/\?.*$/, '')));
        for (const c of code) {
          const x = target.match(c.re)?.[1];
          if (!x || !ctx.ids.has(x)) continue;
          owners.add(x);
          if (c.dir) fromDir.add(x);
        }
      }
    }
    // a shelf's test lists its algorithms by id (const IDS = ['a', 'b']): each named one is an owner
    for (const [, , lit] of text.matchAll(/(['"`])([a-z0-9][a-z0-9-]*)\1/g)) if (ctx.ids.has(lit)) owners.add(lit);
    const [x] = owners;
    if (owners.size === 1 && fromDir.has(x)) owned.set(x, [...(owned.get(x) ?? []), file]);
  }
  ctx.owned[part] = owned;
  return owned;
}

/**
 * Where a part of `id` lived before its folder, expanded (a template may end in -*.test.ts),
 * then the files the part owns by their imports, shallow ones first.
 */
function legacyFiles(ctx, id, engine) {
  const out = [];
  const kernel = ctx.model.sidecar?.[id]?.kernel;
  for (const [part, spec] of Object.entries(ctx.schema.parts)) {
    for (const t of spec.legacy ?? []) {
      if (t.includes('{kernel}') && !kernel) continue;
      const path = t.replaceAll('{id}', id).replaceAll('{engine}', engine ?? '').replaceAll('{kernel}', (kernel ?? '').replaceAll('-', '_'));
      if (!path.includes('*')) {
        if (existsSync(join(ctx.root, path))) out.push({ part, path });
        continue;
      }
      // test/<id>-*.test.ts: the files of this id, not of a longer id it prefixes
      const dir = posix.dirname(path);
      const [head, tail] = posix.basename(path).split('*');
      const longer = [...ctx.ids].filter((x) => x !== id && x.startsWith(`${id}-`));
      for (const f of existsSync(join(ctx.root, dir)) ? readdirSync(join(ctx.root, dir)).sort() : []) {
        if (!f.startsWith(head) || !f.endsWith(tail) || f.length < head.length + tail.length + 1) continue;
        if (longer.some((x) => f === `${x}${tail}` || f.startsWith(`${x}-`))) continue;
        out.push({ part, path: `${dir}/${f}` });
      }
    }
    if (spec.owned_by_imports) {
      const depth = (p) => p.split('/').length;
      const found = [...(ownedByImports(ctx, part, spec).get(id) ?? [])].sort((a, b) => depth(a) - depth(b) || (a < b ? -1 : a > b ? 1 : 0));
      for (const path of found) out.push({ part, path });
    }
  }
  return out;
}

/**
 * One folder (or one live id without a folder) against the schema: its errors, the parts its
 * status requires and lacks, the optional parts it lacks, the files of it still outside it,
 * and whether it conforms (no error, nothing required missing, nothing scattered).
 */
export function checkOne(ctx, id) {
  const entry = ctx.model.entries.find((e) => e.id === id);
  const dir = join(ctx.root, ALGORITHMS, id);
  const r = { id, status: entry?.status ?? null, folder: existsSync(dir), errors: [], required: [], optional: [], scattered: [] };
  r.scattered = legacyFiles(ctx, id, entry?.engine);
  if (!r.folder) {
    r.required = Object.keys(ctx.schema.parts).filter((p) => (ctx.schema.parts[p].required ?? []).includes(r.status));
    r.conform = false;
    return r;
  }
  const readme = join(dir, 'README.md');
  if (existsSync(readme) && readFileSync(readme, 'utf8').replace(/^---\r?\n/, '').startsWith(DERIVED_README)) {
    r.errors.push(`${ALGORITHMS}/${id}/README.md: the old derived package README; run just algo migrate ${id}`);
  }
  const manifest = deriveManifest(ctx, id);
  const parts = partsOf(ctx.root, id, ctx.schema);
  if (!manifest) {
    if (!r.errors.length) r.errors.push(`${ALGORITHMS}/${id}: no README.md holding its catalogue entry`);
  } else {
    if (!entry) r.errors.push(`${ALGORITHMS}/${id}/README.md: not loaded by the catalogue (see npm run catalogue)`);
    for (const e of manifestErrors(ctx, manifest)) r.errors.push(`${ALGORITHMS}/${id}/${MANIFEST}: ${e}`);
    const file = join(dir, MANIFEST);
    const have = existsSync(file) ? readFileSync(file, 'utf8') : null;
    if (have === null) r.errors.push(`${ALGORITHMS}/${id}/${MANIFEST}: missing; run just algo sync ${id}`);
    else if (have !== manifestText(manifest)) r.errors.push(`${ALGORITHMS}/${id}/${MANIFEST}: stale; run just algo sync ${id}`);
  }
  // nothing in a folder that the layout does not declare
  const declared = new Set(Object.values(ctx.schema.parts).map((s) => s.path));
  for (const f of readdirSync(dir).sort()) {
    if (!declared.has(f) && !f.startsWith('.')) r.errors.push(`${ALGORITHMS}/${id}/${f}: not a part of the layout (catalogue/schema/algorithm.yaml)`);
  }
  for (const [p, spec] of Object.entries(ctx.schema.parts)) {
    const at = join(dir, spec.path);
    if (spec.kind === 'dir' && existsSync(at) && !parts[p]) {
      r.errors.push(`${ALGORITHMS}/${id}/${spec.path}: holds no ${spec.match ? spec.match.join(' or ') : `*${spec.suffix}`}`);
    }
  }
  const status = manifest?.status ?? r.status;
  for (const [p, spec] of Object.entries(ctx.schema.parts)) {
    if (parts[p]) continue;
    if ((spec.required ?? []).includes(status)) r.required.push(p);
    else r.optional.push(p);
  }
  const impl = Object.keys(ctx.schema.parts).filter((p) => ctx.schema.parts[p].implementation);
  if ((ctx.schema.implementation_required ?? []).includes(status) && !impl.some((p) => parts[p])) {
    r.required.push(`implementation (${impl.join(', ')})`);
  }
  r.conform = !r.errors.length && !r.required.length && !r.scattered.length;
  return r;
}

/** Every folder and every live entry, checked: the report `just algo check` prints. */
export function checkAll(ctx) {
  const ids = [...new Set([...folderIds(ctx.root),
    ...ctx.model.entries.filter((e) => e.status === 'live').map((e) => e.id)])].sort();
  return ids.map((id) => checkOne(ctx, id));
}

// ---- the ratchet ----------------------------------------------------------------------------

export function readBaseline(root) {
  const file = join(root, BASELINE);
  if (!existsSync(file)) return null;
  return readFileSync(file, 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
}

export const baselineText = (ids) => '# Derived by `just algo baseline`: the live algorithms not yet in conforming folders\n'
  + '# (ADR 0021, rule project.algorithm-folder). This list may only shrink; a new id must conform.\n'
  + `${[...ids].sort().join('\n')}\n`;

/**
 * The ratchet's verdict. A live algorithm that does not conform and is not in the baseline is
 * refused (new, or one that conformed and regressed); an id in the baseline that conforms now or
 * is no longer live makes the baseline stale (shrink it with `just algo baseline`).
 */
export function ratchet(results, baseline) {
  const base = new Set(baseline ?? []);
  const live = results.filter((r) => r.status === 'live');
  const failing = live.filter((r) => !r.conform).map((r) => r.id);
  const refused = failing.filter((id) => !base.has(id));
  const stale = [...base].filter((id) => !failing.includes(id)).sort();
  // a folder of a planned entry, or one the catalogue does not know, must conform outright
  const broken = results.filter((r) => r.status !== 'live' && r.folder && (r.errors.length || r.required.length)).map((r) => r.id);
  return { live: live.length, conform: live.length - failing.length, failing, refused, stale, broken };
}

/** The tally of absent parts over every folder: what the missing-parts report counts. */
export function missingTally(results, schema) {
  const t = Object.fromEntries(Object.keys(schema.parts).map((p) => [p, 0]));
  for (const r of results) if (r.folder) for (const p of [...r.required, ...r.optional]) if (p in t) t[p]++;
  return t;
}

// ---- writing --------------------------------------------------------------------------------

/** Write a folder's manifest when it differs; returns true when it wrote. */
export function syncManifest(ctx, id) {
  const m = deriveManifest(ctx, id);
  if (!m) throw new Error(`${ALGORITHMS}/${id}: no README.md holding its catalogue entry`);
  const errors = manifestErrors(ctx, m);
  if (errors.length) throw new Error(`${ALGORITHMS}/${id}/${MANIFEST}: ${errors.join('; ')}`);
  const file = join(ctx.root, ALGORITHMS, id, MANIFEST);
  const text = manifestText(m);
  if (existsSync(file) && readFileSync(file, 'utf8') === text) return false;
  writeFileSync(file, text);
  return true;
}

/**
 * Scaffold algorithms/<id>/: a README holding a planned entry (the same fields as
 * `npm run catalogue -- new`) and its manifest. Code, tests and benches are added by hand; the
 * check names each one still missing.
 */
export function scaffold(root, id, { title, taxonomy, engine }) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) throw new Error(`${id} is not an id (lowercase words joined by hyphens)`);
  if (!title || !taxonomy || !engine) throw new Error('usage: new <id> --title "<t>" --taxonomy <wing/shelf> --engine <e>');
  const ctx0 = loadContext(root);
  if (ctx0.ids.has(id) || existsSync(join(root, ALGORITHMS, id))) throw new Error(`${id} exists`);
  const shelf = ctx0.model.nodes.find((n) => n.key === taxonomy && !n.children.length);
  if (!shelf) throw new Error(`${taxonomy} is not a shelf (a leaf) of catalogue/taxonomy.yaml`);
  const fm = { id, title, taxonomy, status: 'planned', engine, schema: 'algoglyph.entry/v2', tags: [shelf.title.toLowerCase()] };
  mkdirSync(join(root, ALGORITHMS, id), { recursive: true });
  writeFileSync(join(root, ALGORITHMS, id, 'README.md'),
    `---\n${stringifyYaml(fm, { lineWidth: 0 })}---\n\nOne sentence: what it computes and how to read it.\n`);
  syncManifest(loadContext(root), id);
  return [`${ALGORITHMS}/${id}/README.md`, `${ALGORITHMS}/${id}/${MANIFEST}`];
}

// ---- migration ------------------------------------------------------------------------------

const CODE = /\.(ts|mts|mjs|js)$/;
const TEXT = /\.(ts|mts|mjs|js|md|yaml|yml|json|rs|sh|toml|txt)$|^justfile$/;
// A relative path a file resolves against its own place: a module specifier (an import, a
// re-export, a dynamic import, vitest's module mocks and imports, require, import.meta.glob) or a
// URL built on import.meta.url. Each is rebased the same way when its file moves. The lead is a
// lookbehind, so a specifier inside another's type argument (vi.importActual<typeof
// import('./a')>('./a')) is found as well.
const SPECIFIERS = [
  /(?<=(?:\bfrom|\bimport)\s*\(?\s*|\bvi\.(?:mock|doMock|unmock|doUnmock|importActual|importMock)(?:<[^>]*>)?\(\s*|\brequire(?:\.resolve)?\(\s*|import\.meta\.glob(?:<[^>]*>)?\(\s*)(['"])(\.{1,2}\/[^'"]*)\1/g,
  /(?<=\bnew\s+URL\(\s*)(['"])(\.{1,2}\/[^'"]*)\1(?=\s*,\s*import\.meta\.url\b)/g,
];

/** The moves of one id: [{ from, to }] (files), and the directory prefixes they move. */
export function migrationPlan(ctx, id) {
  const entry = ctx.model.entries.find((e) => e.id === id);
  if (!entry) throw new Error(`${id} is not a catalogue entry`);
  const moves = [];
  const prefixes = [];
  for (const { part, path } of legacyFiles(ctx, id, entry.engine)) {
    if (part === 'readme') moves.push({ from: path, to: `${ALGORITHMS}/${id}/README.md` });
    else if (part === 'tests') {
      // test/hot-loops/<id>.test.ts beside test/<id>.test.ts keeps its directory in its name
      const base = posix.basename(path);
      const taken = (n) => moves.some((m) => m.to === `${ALGORITHMS}/${id}/tests/${n}`) || existsSync(join(ctx.root, ALGORITHMS, id, 'tests', n));
      const name = taken(base) ? `${posix.dirname(path).replace(/^test\//, '').replaceAll('/', '-')}-${base}` : base;
      moves.push({ from: path, to: `${ALGORITHMS}/${id}/tests/${name}` });
    }
    else if (part === 'plate' && path.endsWith('/')) {
      prefixes.push({ from: path, to: `${ALGORITHMS}/${id}/plate/` });
      for (const f of filesUnder(join(ctx.root, path))) moves.push({ from: `${path}${f}`, to: `${ALGORITHMS}/${id}/plate/${f}` });
    }
    // an engine kernel (src/kernels/<engine>/<id>.ts) and a sidecar's Rust stay: the engine
    // harnesses and the kernels' build script read them there (ADR 0021, next steps)
  }
  return { id, moves, prefixes };
}

/** Map a repository path through a plan: a moved file, or a path under a moved directory. */
function mapPath(plan, p) {
  for (const m of plan.moves) if (m.from === p) return m.to;
  for (const d of plan.prefixes) if (p.startsWith(d.from)) return d.to + p.slice(d.from.length);
  return null;
}

/** A specifier's target through a plan, trying the extensions an import may leave out. */
function mapTarget(plan, target) {
  for (const ext of ['', '.ts', '.mjs', '.js', '/index.ts']) {
    const to = mapPath(plan, target + ext);
    if (to) return ext ? to.slice(0, -ext.length) : to;
  }
  return null;
}

const relSpec = (fromFile, target) => {
  const r = posix.relative(posix.dirname(fromFile), target);
  return r.startsWith('.') ? r : `./${r}`;
};

/** A file's text with its relative specifiers rewritten for its new place and the moved files. */
export function rewriteSpecifiers(plan, oldFile, newFile, text) {
  const rebase = (all, q, raw) => {
    const [spec, query] = [raw.replace(/\?.*$/, ''), raw.includes('?') ? raw.slice(raw.indexOf('?')) : ''];
    const target = posix.normalize(posix.join(posix.dirname(oldFile), spec));
    const moved = mapTarget(plan, target) ?? target;
    if (oldFile === newFile && moved === target) return all;
    return `${q}${relSpec(newFile, moved)}${spec.endsWith('/') ? '/' : ''}${query}${q}`;
  };
  return SPECIFIERS.reduce((out, re) => out.replace(re, rebase), text);
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A repository path starts the text or a word, follows `./` or `../`, or a GitHub blob/tree
// link; never a named directory: test/fixtures/x/src/plates/a is a frozen copy, not src/plates/a.
const PATH_START = '(?<=^|[^\\w./-]|(?:^|[^\\w.-])(?:\\.\\.?/)+|/(?:blob|tree)/[\\w.-]+/)';

/** Repository paths written in text (docs, configs, tests' messages) rewritten through a plan. */
export function rewritePaths(plan, text) {
  let out = text;
  for (const m of plan.moves) {
    if (m.from.startsWith('src/plates/')) continue;
    out = out.replace(new RegExp(`${PATH_START}${escape(m.from)}`, 'g'), m.to);
  }
  for (const d of plan.prefixes) {
    const bare = d.from.replace(/\/$/, '');
    out = out.replace(new RegExp(`${PATH_START}${escape(bare)}(?![\\w-])/?`, 'g'),
      (s) => (s.endsWith('/') ? d.to : d.to.replace(/\/$/, '')));
  }
  return out;
}

const git = (root, args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });

/** Files a branch changed since it left HEAD's history: what a migration must not touch. */
export function touchedBy(root, ref) {
  const base = git(root, ['merge-base', 'HEAD', ref]).trim();
  return git(root, ['diff', '--name-only', base, ref]).split('\n').filter(Boolean);
}

/**
 * Whether `text`, a migration's rewrite of `file`, merges cleanly with what branch `ref` did to
 * the same file since it left HEAD's history: git's own three-way merge, so an edit to other
 * lines is no clash. A file the branch added or deleted never merges cleanly here.
 */
export function mergesCleanly(root, ref, file, text) {
  const base = git(root, ['merge-base', 'HEAD', ref]).trim();
  const show = (rev) => {
    const r = spawnSync('git', ['show', `${rev}:${file}`], { cwd: root, encoding: 'utf8' });
    return r.status === 0 ? r.stdout : null;
  };
  const [was, theirs] = [show(base), show(ref)];
  if (was === null || theirs === null) return false;
  const dir = mkdtempSync(join(tmpdir(), 'algo-merge-'));
  try {
    const [o, b, t] = ['ours', 'base', 'theirs'].map((n) => join(dir, n));
    writeFileSync(o, text);
    writeFileSync(b, was);
    writeFileSync(t, theirs);
    execFileSync('git', ['merge-file', '-q', '-p', o, b, t], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

/**
 * Plan and, unless `dryRun`, run the migration of one id: git mv every scattered file into the
 * folder, rewrite the moved files' imports, every import of them and every written path to
 * them, merge an old derived package README into the entry as its derived region, and write the
 * manifest. `guard` lists open branches: a file one of them changes may not be moved, and may be
 * edited only when the two edits merge cleanly; it refuses before it moves anything. Returns what it did (or would do).
 */
export function migrate(root, id, { dryRun = false, guard = [] } = {}) {
  const ctx = loadContext(root);
  const plan = migrationPlan(ctx, id);
  if (!plan.moves.length && existsSync(join(root, ALGORITHMS, id, MANIFEST))) return { ...plan, edits: [], wrote: [] };
  const tracked = git(root, ['ls-files']).split('\n').filter(Boolean);
  const edits = [];
  for (const f of tracked) {
    if (!existsSync(join(root, f)) || f.startsWith('.ai/local/') || f === BASELINE) continue;
    const name = posix.basename(f);
    if (!TEXT.test(name)) continue;
    const to = mapPath(plan, f) ?? f;
    const text = readFileSync(join(root, f), 'utf8');
    let next = CODE.test(name) ? rewriteSpecifiers(plan, f, to, text) : text;
    if (!f.startsWith('public/')) next = rewritePaths(plan, next);
    if (next !== text) edits.push({ file: to, from: f, text: next });
  }
  // a moved file the branch changes is a clash; an edited one only when the edits conflict
  const moved = new Set(plan.moves.map((m) => m.from));
  const edited = new Map(edits.map((e) => [e.from, e.text]));
  const clashes = [];
  for (const ref of guard) {
    for (const f of touchedBy(root, ref)) {
      if (moved.has(f)) clashes.push(`${f} (changed on ${ref})`);
      else if (edited.has(f) && !mergesCleanly(root, ref, f, edited.get(f))) clashes.push(`${f} (conflicts with ${ref})`);
    }
  }
  if (clashes.length) {
    const e = new Error(`migrate ${id}: refused, an open branch changes ${clashes.length} file(s) it would move or conflicts with its edits:\n  ${clashes.join('\n  ')}`);
    e.code = 'guard';
    throw e;
  }
  const result = { ...plan, edits: edits.map((e) => e.file), wrote: [] };
  if (dryRun) return result;
  // an old derived package README gives way to the entry; its derived part becomes the region
  const readme = join(root, ALGORITHMS, id, 'README.md');
  let region = null;
  if (existsSync(readme) && !isEntryReadme(readFileSync(readme, 'utf8'))) {
    const old = readFileSync(readme, 'utf8');
    const at = old.indexOf('## Parameters');
    region = at >= 0 ? old.slice(at) : null;
    git(root, ['rm', '-q', relative(root, readme)]);
  }
  for (const m of plan.moves) {
    mkdirSync(dirname(join(root, m.to)), { recursive: true });
    git(root, ['mv', m.from, m.to]);
  }
  for (const e of edits) writeFileSync(join(root, e.file), e.text);
  if (region !== null) writeFileSync(readme, withRegion(readFileSync(readme, 'utf8'), region));
  for (const d of plan.prefixes) if (existsSync(join(root, d.from)) && !readdirSync(join(root, d.from)).length) rmSync(join(root, d.from), { recursive: true });
  if (syncManifest(loadContext(root), id)) result.wrote.push(`${ALGORITHMS}/${id}/${MANIFEST}`);
  git(root, ['add', '--', `${ALGORITHMS}/${id}`, ...edits.map((e) => e.file)]);
  return result;
}

/** An entry README with the package's derived region in place (appended when it has none). */
export function withRegion(text, region) {
  const block = `${REGION_BEGIN}\n\n${region.replace(/\s*$/, '\n')}\n${REGION_END}\n`;
  const a = text.indexOf(REGION_BEGIN);
  if (a >= 0) {
    const b = text.indexOf(REGION_END, a);
    return text.slice(0, a) + block + (b < 0 ? '' : text.slice(b + REGION_END.length).replace(/^\n/, ''));
  }
  return `${text.replace(/\s*$/, '')}\n\n${block}`;
}

// ---- the schema's documentation -------------------------------------------------------------

/** docs/ALGORITHM-SCHEMA.md, generated from the schema's `doc` fields. */
export function schemaDoc(root) {
  const schema = loadFolderSchema(root);
  const entry = parseYaml(readFileSync(join(root, 'catalogue/schema/entry.yaml'), 'utf8'));
  const cell = (s) => String(s ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ');
  const lines = [
    '<!-- Generated by `just algo schema-doc` from catalogue/schema/algorithm.yaml and',
    'catalogue/schema/entry.yaml; `just algo check` refuses a stale copy. Edit the schemas. -->',
    '',
    '# The algorithm folder',
    '',
    'Every algorithm has its own folder, `algorithms/<id>/` (ADR 0021, rule',
    '`project.algorithm-folder`). `just algo new <id>` scaffolds one, `just algo check [id]` checks',
    'it and prints what is missing, `just algo migrate <id>` moves a scattered algorithm into it,',
    'and `just algo sync` writes the derived manifest.',
    '',
    '## Parts',
    '',
    '| Part | Path | Required for | Before the folder | What it is |',
    '|---|---|---|---|---|',
    ...Object.entries(schema.parts).map(([p, s]) => `| ${p} | \`${s.path}${s.kind === 'dir' ? '/' : ''}\` | ${(s.required ?? []).join(', ') || 'optional'}${s.implementation ? ' (one implementation part for live)' : ''} | ${[...(s.legacy ?? []).map((l) => `\`${l}\``), ...(s.owned_by_imports ? [`a file under \`${s.owned_by_imports.under}\` owned by its imports`] : [])].join(', ')} | ${cell(s.doc)} |`),
    '',
    '## `algorithm.toml`',
    '',
    '| Field | Type | Required | Meaning |',
    '|---|---|---|---|',
    ...fieldPaths(schema).map((f) => `| \`${f.path}\` | ${f.type}${f.values ? ` (${f.values.join(', ')})` : ''} | ${f.required ? 'yes' : ''} | ${cell(f.doc)} |`),
    '',
    '## README front matter (the catalogue entry)',
    '',
    '| Field | Type | Required | Meaning |',
    '|---|---|---|---|',
    ...fieldPaths(entry).map((f) => `| \`${f.path}\` | ${f.type} | ${f.required ? 'yes' : ''} | ${cell(f.doc)} |`),
    '',
  ];
  return lines.join('\n');
}

export const SCHEMA_DOC = 'docs/ALGORITHM-SCHEMA.md';
