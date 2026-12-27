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
  ALGORITHMS, DERIVED_README, filesUnder, folderIds, isEntryReadme, loadFolderSchema, manifestParts, partsOf,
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
// The graph uses a single namespace for both ends of a block. Keep the original API field
// in 'from' whenever normalisation, truncation or a collision changes its port id.
function seriesPort(used, key, rest) {
  const clean = key.replace(/[^a-z0-9]/g, '');
  const stem = (/^[a-z]/.test(clean) ? clean : 'p' + clean).slice(0, 16);
  let id = stem;
  for (let n = 2; used.has(id); n++) {
    const suffix = String(n);
    id = stem.slice(0, 16 - suffix.length) + suffix;
  }
  used.add(id);
  return { id, ...(id !== key ? { from: key } : {}), ...rest };
}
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
  const out = cap.output_schema?.properties ?? {};
  const scalars = Object.keys(out).filter((k) => numeric(out[k]));
  const used = new Set(scalars.length ? ['readouts'] : []);
  const inputs = [];
  const params = [];
  for (const [k, s] of Object.entries(props)) {
    const p = card.get(k) ?? {};
    const label = p.label ?? words(k);
    const min = p.min ?? s.minimum;
    const max = p.max ?? s.maximum;
    if (s.type === 'array' && numeric(s.items)) {
      inputs.push(seriesPort(used, k, { label, kind: 'series', unit: '1', index: '1', required: false }));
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
  const outputs = [
    ...(scalars.length ? [{ id: 'readouts', label: 'Readouts', kind: 'record', fields: scalars }] : []),
    ...Object.keys(out).filter((k) => out[k].type === 'array' && numeric(out[k].items))
      .map((k) => seriesPort(used, k, { label: words(k), kind: 'series', unit: '1', index: '1' })),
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
    parts: { ...manifestParts(ctx.root, id, ctx.schema), manifest: true },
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

/** Where a part of `id` lived before its folder, expanded; a template may end in -*.test.ts. */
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

/** Write the bench file of a live algorithm that has none: `bench(id)` derives what there is to time. */
export function syncBench(ctx, id) {
  const dir = join(ctx.root, ALGORITHMS, id, 'benches');
  const live = ctx.model.entries.some((e) => e.id === id && e.status === 'live');
  if (!live || (existsSync(dir) && readdirSync(dir).some((f) => f.endsWith('.bench.ts')))) return false;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${id}.bench.ts`), `import { bench } from '../../../test/support/bench';\n\nbench('${id}');\n`);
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
// a relative module specifier in an import, a dynamic import, vi.mock or import.meta.glob
const SPECIFIER = /((?:from|import)\s*\(?\s*|vi\.mock\(\s*|import\.meta\.glob(?:<[^>]*>)?\(\s*)(['"])(\.{1,2}\/[^'"]*)\2/g;

// any other quoted relative path of a moved file: a module a test mocks by a name it keeps in a constant
const QUOTED = /(['"`])(\.{1,2}\/[\w./-]+)\1/g;

/** The moves of one id: [{ from, to }] (files), and the directory prefixes they move. */
export function migrationPlan(ctx, id) {
  const entry = ctx.model.entries.find((e) => e.id === id);
  if (!entry) throw new Error(`${id} is not a catalogue entry`);
  const moves = [];
  const prefixes = [];
  for (const { part, path } of legacyFiles(ctx, id, entry.engine)) {
    if (part === 'readme') moves.push({ from: path, to: `${ALGORITHMS}/${id}/README.md` });
    else if (part === 'tests') moves.push({ from: path, to: `${ALGORITHMS}/${id}/tests/${posix.basename(path)}` });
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
  plan.index ??= new Map(plan.moves.map((m) => [m.from, m.to]));
  const to = plan.index.get(p);
  if (to) return to;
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

/**
 * A file's text with its relative specifiers rewritten for its new place and the moved files. In a
 * moved file every other quoted relative path that names a file of `tracked` follows it too.
 */
export function rewriteSpecifiers(plan, oldFile, newFile, text, tracked = new Set()) {
  const names = (target) => ['', '.ts', '.mjs', '.js', '/index.ts'].some((ext) => tracked.has(target + ext));
  const taken = new Set();
  const out = text.replace(SPECIFIER, (all, lead, q, raw) => {
    const [spec, query] = [raw.replace(/\?.*$/, ''), raw.includes('?') ? raw.slice(raw.indexOf('?')) : ''];
    const target = posix.normalize(posix.join(posix.dirname(oldFile), spec));
    const moved = mapTarget(plan, target) ?? target;
    if (oldFile === newFile && moved === target) return all;
    const next = `${relSpec(newFile, moved)}${spec.endsWith('/') ? '/' : ''}${query}`;
    taken.add(next);
    return `${lead}${q}${next}${q}`;
  });
  if (oldFile === newFile) return out;
  return out.replace(QUOTED, (all, q, spec) => {
    const target = posix.normalize(posix.join(posix.dirname(oldFile), spec));
    return taken.has(spec) || !names(target) ? all : `${q}${relSpec(newFile, mapTarget(plan, target) ?? target)}${q}`;
  });
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A repository path starts the text or a word, follows `./` or `../`, or a GitHub blob/tree
// link; never a named directory: test/fixtures/x/src/plates/a is a frozen copy, not src/plates/a.
const PATH_START = '(?<=^|[^\\w./-]|(?:^|[^\\w.-])(?:\\.\\.?/)+|/(?:blob|tree)/[\\w.-]+/)';

/** Repository paths written in text (docs, configs, tests' messages) rewritten through a plan. */
export function rewritePaths(plan, text) {
  let out = text;
  for (const m of plan.moves) {
    if (m.from.startsWith('src/plates/') || !out.includes(m.from)) continue;
    out = out.replace(new RegExp(`${PATH_START}${escape(m.from)}`, 'g'), m.to);
  }
  for (const d of plan.prefixes) {
    const bare = d.from.replace(/\/$/, '');
    if (!out.includes(bare)) continue;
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

/** The migration of one id: `migrateAll` of it. */
export const migrate = (root, id, options) => migrateAll(root, [id], options);

/**
 * Plan and, unless `dryRun`, run the migration of these ids as one: the catalogue and the tracked
 * files are read once however many ids there are. It git mvs every scattered file into its
 * folder, rewrite the moved files' imports, every import of them and every written path to
 * them, merge an old derived package README into the entry as its derived region, and write the
 * manifest. `guard` lists open branches: a file one of them changes may not be moved, and may be
 * edited only when the two edits merge cleanly; it refuses before it moves anything. Returns what it did (or would do).
 */
export function migrateAll(root, ids, { dryRun = false, guard = [] } = {}) {
  const ctx = loadContext(root);
  const plans = ids.map((id) => migrationPlan(ctx, id))
    .filter((p) => p.moves.length || !existsSync(join(root, ALGORITHMS, p.id, MANIFEST)));
  const id = ids.length === 1 ? ids[0] : `${ids.length} algorithms`;
  const plan = { id, moves: plans.flatMap((p) => p.moves), prefixes: plans.flatMap((p) => p.prefixes) };
  const shared = plan.moves.find((m, i) => plan.moves.findIndex((o) => o.from === m.from) !== i);
  if (shared) throw new Error(`migrate ${id}: ${shared.from} belongs to two of them`);
  if (!plans.length) return { ...plan, edits: [], wrote: [] };
  const tracked = git(root, ['ls-files']).split('\n').filter(Boolean);
  const known = new Set(tracked);
  const edits = [];
  for (const f of tracked) {
    if (!existsSync(join(root, f)) || f.startsWith('.ai/local/') || f === BASELINE) continue;
    const name = posix.basename(f);
    if (!TEXT.test(name)) continue;
    const to = mapPath(plan, f) ?? f;
    const text = readFileSync(join(root, f), 'utf8');
    let next = CODE.test(name) ? rewriteSpecifiers(plan, f, to, text, known) : text;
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
  const regions = [];
  for (const p of plans) {
    const readme = join(root, ALGORITHMS, p.id, 'README.md');
    if (!existsSync(readme) || isEntryReadme(readFileSync(readme, 'utf8'))) continue;
    const old = readFileSync(readme, 'utf8');
    const at = old.indexOf('## Parameters');
    if (at >= 0) regions.push([readme, old.slice(at)]);
    git(root, ['rm', '-q', relative(root, readme)]);
  }
  for (const m of plan.moves) {
    mkdirSync(dirname(join(root, m.to)), { recursive: true });
    git(root, ['mv', m.from, m.to]);
  }
  for (const e of edits) writeFileSync(join(root, e.file), e.text);
  for (const [readme, region] of regions) writeFileSync(readme, withRegion(readFileSync(readme, 'utf8'), region));
  for (const d of plan.prefixes) if (existsSync(join(root, d.from)) && !readdirSync(join(root, d.from)).length) rmSync(join(root, d.from), { recursive: true });
  const after = loadContext(root);
  for (const p of plans) if (syncManifest(after, p.id)) result.wrote.push(`${ALGORITHMS}/${p.id}/${MANIFEST}`);
  git(root, ['add', '--', ...plans.map((p) => `${ALGORITHMS}/${p.id}`), ...edits.map((e) => e.file)]);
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
    ...Object.entries(schema.parts).map(([p, s]) => `| ${p} | \`${s.path}${s.kind === 'dir' ? '/' : ''}\` | ${(s.required ?? []).join(', ') || 'optional'}${s.implementation ? ' (one implementation part for live)' : ''} | ${(s.legacy ?? []).map((l) => `\`${l}\``).join(', ')} | ${cell(s.doc)} |`),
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
