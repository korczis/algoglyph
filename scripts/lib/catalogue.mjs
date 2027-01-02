// The catalogue: the single description of the collection (ADR 0004). Read by the Vite plugin
// (virtual:catalogue, what the site ships), by scripts/catalogue.mjs (validation, scaffolding,
// the derived plan) and by scripts/build-readme.mjs. One parser, so the three cannot disagree.
//
//   catalogue/taxonomy.yaml        the classification tree, any depth, in display order
//   catalogue/labs.yaml            comparison labs: id, title, summary, engine, metrics
//   catalogue/sources.yaml         cited works and practice areas
//   catalogue/sources/<id>.yaml    optional: a cited work's algorithms by chapter and section (source-inventory.mjs)
//   catalogue/entries/<id>.md      one algorithm: YAML front matter + body (summary, notes)
//   algorithms/<id>/README.md      the same, inside the algorithm's own folder (ADR 0021); an
//                                  id lives in one of the two places, never both
//   catalogue/<family>-sidecar.yaml  optional: entry id -> kernel of a compiled module, played
//                                  by the adapter src/kernels/<family>-wasm/index.ts
//   catalogue/figures/             figure occurrences of cited works (ADR 0009, ./figures.mjs)
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, relative } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { claimErrors } from './claims.mjs';
import { dataErrors } from './data.mjs';
import { loadFigures } from './figures.mjs';
import { INPUTS_FILE, inputErrors, readInputs } from './inputs.mjs';
import { INVENTORY_DIR, loadInventories } from './source-inventory.mjs';
import { check, loadSchema } from './schema.mjs';
import { entryTools } from './algorithm-tools.mjs';
import { folderEntries, folderIds, folderPlates, withoutRegion } from './folders.mjs';
import { loadShape, wingSizeErrors } from './shape.mjs';

/** Lean 4 source without its comments (line `--`, nested block `/- -/`, doc comments included). */
export function leanCode(text) {
  let out = '';
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    if (text.startsWith('/-', i)) { depth++; i++; continue; }
    if (depth && text.startsWith('-/', i)) { depth--; i++; continue; }
    if (depth) continue;
    if (text.startsWith('--', i)) { while (i < text.length && text[i] !== '\n') i++; out += '\n'; continue; }
    out += text[i];
  }
  return out;
}

/** True when a Lean 4 file proves what it states: no `sorry` (or `admit`) outside comments. */
export function leanProved(text) {
  return !/\b(sorry|admit)\b/.test(leanCode(text));
}

export const STATUSES = ['live', 'planned'];
/** A lab compares at least this many entries; the site and the gate read the same constant. */
export const LAB_MIN = 2;
export const MODES = ['2d', 'webgl', 'three'];
/**
 * Engines a kernel may name; `custom` is a bespoke plate: algorithms/<id>/plate/plate.ts, or
 * src/plates/<id>/plate.ts for one not yet in its folder (ADR 0021).
 */
export const ENGINES = ['custom', 'array', 'tree', 'hash', 'graph', 'geometry', 'string',
  'numeric', 'signal', 'systems', 'stochastic', 'grid'];
const ID = /^[a-z0-9][a-z0-9-]*$/;
// the keys an entry may carry are declared in catalogue/schema/entry.yaml, not here
// A public tree never carries a locator into someone's machine or private code (ADR 0004 §8).
const LOCATORS = [
  [/(^|[\s(])(~\/|\/Users\/|\/home\/)/, 'a home-directory path'],
  [/\b[\w./-]+\.(ex|exs|rs|py|mjs|js|ts|tsx|sql|sh):\d+/, 'a source file and line'],
  [/\bapps\/[\w-]+\/lib\//, 'a path into an umbrella application'],
];

function readYaml(file, errors) {
  try {
    return parseYaml(readFileSync(file, 'utf8')) ?? {};
  } catch (e) {
    errors.push(`${file}: ${e.message.split('\n')[0]}`);
    return {};
  }
}

/** Split `---\nYAML\n---\nbody` into its two halves. */
/**
 * What an entry lacks to be `documented`, the second maturity profile (ADR 0006 §4): reading
 * notes, sources, and at least one of pedagogy, algorithm and bounds. The one definition: the
 * maturity profile and the documented-wing gate both read it.
 */
export function documentedGaps(e) {
  return [
    !e.notes.length && 'reading notes',
    !e.sources.length && 'sources',
    !(e.pedagogy || e.algorithm || e.bounds) && 'one of pedagogy, algorithm, bounds',
  ].filter(Boolean);
}

export function splitFrontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { head: m[1], body: m[2] } : null;
}

/** A fenced block, a diagram or code: the document draws it, and a paragraph would show its source. */
const FENCED = /^(`{3,}|~{3,})[^\n]*\n[\s\S]*?^\1[ \t]*\r?$/gm;

/** Paragraphs of a Markdown body: blank-line separated, inner newlines folded to spaces, no fenced block. */
export function paragraphs(body) {
  return body.replace(FENCED, '').split(/\r?\n\s*\r?\n/).map((s) => s.replace(/\s*\r?\n\s*/g, ' ').trim())
    .filter(Boolean);
}

function privateTerms() {
  // An optional, untracked deny-list of names that must never reach this public tree.
  const file = process.env.ALGOGLYPH_PRIVATE_TERMS
    ?? join(homedir(), '.config', 'algoglyph', 'private-terms');
  if (!existsSync(file)) return [];
  return readFileSync(file, 'utf8').split('\n').map((s) => s.trim())
    .filter((s) => s && !s.startsWith('#'));
}

const NODE_KEYS = ['id', 'title', 'summary', 'children'];
/** Walk the taxonomy: every node with its full path, plus the ordered list of leaves. */
function walkTaxonomy(nodes, errors, prefix = [], out = { byPath: new Map(), leaves: [] }) {
  const seen = new Set();
  for (const [i, n] of (nodes ?? []).entries()) {
    const where = `taxonomy ${[...prefix, n?.id ?? `#${i}`].join('/')}`;
    if (!n || typeof n !== 'object') { errors.push(`${where}: not a node`); continue; }
    if (!ID.test(String(n.id ?? ''))) errors.push(`${where}: id must match ${ID}`);
    if (seen.has(n.id)) errors.push(`${where}: duplicate id among siblings`);
    seen.add(n.id);
    if (!n.title) errors.push(`${where}: title is required`);
    if (!n.summary) errors.push(`${where}: summary is required`);
    // an unquoted comma ends a value inside { … }: 85 summaries were cut there, and the site showed the stumps
    const stray = Object.keys(n).filter((k) => !NODE_KEYS.includes(k));
    if (stray.length) errors.push(`${where}: unknown key ${JSON.stringify(stray[0])}: quote a summary that holds a comma`);
    if (n.summary && !/[.!?]$/.test(String(n.summary))) errors.push(`${where}: the summary is a sentence and ends with a full stop`);
    const path = [...prefix, n.id];
    const key = path.join('/');
    out.byPath.set(key, { id: n.id, title: n.title, summary: n.summary, path,
      depth: path.length, children: (n.children ?? []).map((c) => [...path, c.id].join('/')) });
    if (n.children?.length) walkTaxonomy(n.children, errors, path, out);
    else out.leaves.push(key);
  }
  return out;
}

function list(dir, pred) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => pred(join(dir, f), f)).sort();
}

/** A sidecar file and the family it names: catalogue/<family>-sidecar.yaml. */
const SIDECAR_FILE = /^([a-z0-9][a-z0-9-]*)-sidecar\.yaml$/;
/** Engines a sidecar adapter plays: its sidecarKernel(id) returns that engine's kernel. */
export const SIDECAR_ENGINES = ['array'];

/**
 * The kernel manifest of a family's compiled module, crates/algoglyph-kernels/src/<family>/
 * kernels.json: every kernel id the module exports, with what the kernel declares about itself
 * (stable, in_place, kind). The crate's native tests refuse a stale copy, so the catalogue can
 * trust it without building the module.
 */
export function manifestPath(family) {
  return `crates/algoglyph-kernels/src/${family}/kernels.json`;
}

/**
 * Every catalogue/<family>-sidecar.yaml, each with the adapter directory that plays it
 * (src/kernels/<family>-wasm) and the kernels of its module's manifest, and every record of them
 * (`entries: [{ id, kernel, engine, existing?, in_place?, ... }]`) with the sidecar it came
 * from. No sidecar file means no records. Keys a record carries beyond these are the family's
 * own data and are not read here.
 */
export function readSidecars(root, errors = []) {
  const dir = join(root, 'catalogue');
  const files = [];
  const records = [];
  for (const f of list(dir, (_, f) => SIDECAR_FILE.test(f))) {
    const file = `catalogue/${f}`;
    const family = SIDECAR_FILE.exec(f)[1];
    const adapter = `${family}-wasm`;
    const manifest = manifestPath(family);
    let kernels = new Map();
    try {
      const m = JSON.parse(readFileSync(join(root, manifest), 'utf8'));
      kernels = new Map((m.kernels ?? []).map((k) => [k.id, k]));
    } catch (e) {
      errors.push(`${file}: its module's manifest ${manifest} cannot be read (${e.message})`);
    }
    files.push({ file, adapter, manifest, kernels });
    const doc = readYaml(join(dir, f), errors);
    if (!Array.isArray(doc.entries)) { errors.push(`${file}: entries must be a list`); continue; }
    for (const [i, r] of doc.entries.entries()) {
      const bad = ['id', 'kernel', 'engine'].filter((k) => typeof r?.[k] !== 'string' || !r[k]);
      if (bad.length) {
        errors.push(`${file} record #${i + 1}: ${bad.join(', ')} required`);
        continue;
      }
      records.push({ id: r.id, kernel: r.kernel, engine: r.engine, existing: r.existing === true,
        inPlace: typeof r.in_place === 'boolean' ? r.in_place : undefined,
        maxN: r.max_n, maxNOf: r.max_n_of, options: r.options, auxScale: r.aux_scale,
        meta: kernels.get(r.kernel), manifest, sidecar: file, adapter });
    }
  }
  return { files, records };
}

/** The keys of one sidecar option, all of them; any other key is refused. */
export const OPTION_KEYS = ['name', 'label', 'min', 'max', 'step', 'default', 'own', 'unit'];
/** An option's values are the u32 words the kernel reads (abi.rs ag_sort_options). */
const U32_MAX = 2 ** 32 - 1;

/**
 * A record's `options`, validated: the constants of its kernel a plate may tune, each a slider
 * `{ name, label, min, max, step, default, own?, unit? }`. Every name is one the kernel's manifest
 * says it reads (derived from its source by build.rs), every number a whole u32, the default on
 * the slider's grid. `own` is the kernel's own value where the plate opens at another, so that the
 * method shows at a size a plate can play: also on the grid, never the default, and named by the
 * label, so the plate always says its constant is not the full-size one. Returns the options to
 * ship (none when any is wrong) and pushes the errors.
 */
export function sidecarOptions(raw, reads, what, errors) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) { errors.push(`${what}: options must be a list`); return []; }
  const before = errors.length;
  const out = [];
  const seen = new Set();
  for (const [i, o] of raw.entries()) {
    const at = `${what}: option ${typeof o?.name === 'string' ? o.name : `#${i + 1}`}`;
    if (!o || typeof o !== 'object' || Array.isArray(o)) { errors.push(`${at}: not a mapping`); continue; }
    const unknown = Object.keys(o).filter((k) => !OPTION_KEYS.includes(k));
    if (unknown.length) {
      errors.push(`${at}: unknown key${unknown.length > 1 ? 's' : ''} ${unknown.join(', ')}; `
        + `an option has only ${OPTION_KEYS.join(', ')}`);
    }
    if (typeof o.name !== 'string' || !o.name) { errors.push(`${at}: name required`); continue; }
    if (seen.has(o.name)) errors.push(`${at}: declared twice`);
    seen.add(o.name);
    if (!reads.includes(o.name)) {
      errors.push(`${at}: the kernel does not read it (its manifest lists `
        + `${reads.length ? reads.join(', ') : 'no options'})`);
    }
    if (typeof o.label !== 'string' || !o.label.trim()) errors.push(`${at}: label required`);
    if (o.unit !== undefined && (typeof o.unit !== 'string' || !o.unit.trim())) {
      errors.push(`${at}: unit must be a non-empty string`);
    }
    const bad = ['min', 'max', 'step', 'default'].filter((k) => !Number.isInteger(o[k]) || o[k] < 0 || o[k] > U32_MAX);
    if (bad.length) {
      errors.push(`${at}: ${bad.join(', ')} must be whole numbers from 0 to ${U32_MAX} (the kernel reads a u32)`);
      continue;
    }
    if (o.step < 1) errors.push(`${at}: step must be at least 1`);
    else if (o.min >= o.max) errors.push(`${at}: min ${o.min} must be below max ${o.max}`);
    else if ((o.max - o.min) % o.step) errors.push(`${at}: step ${o.step} does not divide the range ${o.min}..${o.max}`);
    else if (o.default < o.min || o.default > o.max) {
      errors.push(`${at}: default ${o.default} lies outside ${o.min}..${o.max}`);
    } else if ((o.default - o.min) % o.step) {
      errors.push(`${at}: default ${o.default} is off the slider's grid (${o.min} + a multiple of ${o.step})`);
    } else if (o.own !== undefined) {
      if (!Number.isInteger(o.own) || o.own < o.min || o.own > o.max || (o.own - o.min) % o.step) {
        errors.push(`${at}: own ${o.own} is not a value of the slider ${o.min}..${o.max} by ${o.step}`);
      } else if (o.own === o.default) {
        errors.push(`${at}: own ${o.own} is the default; name it only when the plate opens at another value`);
      } else if (!new RegExp(`(^|\\D)${o.own}(\\D|$)`).test(String(o.label))) {
        errors.push(`${at}: opens at ${o.default}, but its label does not say the kernel's own value ${o.own}`);
      }
    }
    out.push({ name: o.name, label: o.label, min: o.min, max: o.max, step: o.step, default: o.default,
      ...(o.own !== undefined ? { own: o.own } : {}), ...(o.unit !== undefined ? { unit: o.unit } : {}) });
  }
  return errors.length > before ? [] : out;
}

/**
 * What code exists, by convention only: plate directories, kernel files and the sidecar
 * records that map an entry to a compiled kernel. A sidecar's adapter directory holds no
 * kernels of its own.
 */
export function discoverCode(root, errors = []) {
  const legacy = list(join(root, 'src/plates'), (p) => statSync(p).isDirectory()
    && existsSync(join(p, 'plate.ts')));
  const inFolders = folderPlates(root);
  // where each plate's plate.ts is, from the repository root; a plate in both places is refused
  const plateFiles = Object.fromEntries([
    ...legacy.map((id) => [id, `src/plates/${id}/plate.ts`]),
    ...inFolders.map((id) => [id, `algorithms/${id}/plate/plate.ts`])]);
  for (const id of inFolders) {
    if (legacy.includes(id)) errors.push(`algorithms/${id}/plate: src/plates/${id} is the same plate; one of them must go`);
  }
  const plates = [...new Set([...legacy, ...inFolders])].sort();
  const { files: sidecarFiles, records: sidecars } = readSidecars(root, errors);
  const adapters = new Set(sidecarFiles.map((s) => s.adapter));
  const kernels = [];
  for (const engine of list(join(root, 'src/kernels'), (p, f) => statSync(p).isDirectory()
    && !adapters.has(f))) {
    for (const f of list(join(root, 'src/kernels', engine), (_, f) => f.endsWith('.ts')
      && !f.startsWith('_'))) kernels.push({ engine, id: basename(f, '.ts') });
  }
  // the engines whose kernels may live in their algorithm's folder; src/registry.ts globs the same
  for (const id of folderIds(root)) for (const engine of ['array', 'geometry', 'string', 'signal', 'stochastic']) {
    const file = `algorithms/${id}/plate/${engine}.ts`;
    if (!existsSync(join(root, file))) continue;
    if (kernels.some((k) => k.id === id) || plates.includes(id)) {
      errors.push(`${file}: another implementation already plays ${id}`);
    }
    kernels.push({ engine, id });
  }
  const engines = list(join(root, 'src/engines'), (p) => statSync(p).isDirectory()
    && existsSync(join(p, 'index.ts')));
  return { plates, plateFiles, kernels, engines, sidecars, sidecarFiles: sidecarFiles.map((s) => s.file) };
}

/**
 * Load and validate the catalogue. Returns the derived model and every error found; a caller
 * that ships the model must refuse it while `errors` is not empty.
 */
/** Pairs of entries that each declare the other (related or a typed relation; a prerequisite is
 * reading order, not a link, and does not count). A link is declared once and its reverse derived,
 * so such a pair is refused; scripts/relations-one-side.mjs collapses them by a stated rule.
 * Input: [{ id, declared: [{ type, target }] }]. Output: sorted [a, b] pairs with a < b. */
export function twoSidedPairs(entries) {
  const out = new Map();
  const links = new Map(entries.map((e) => [e.id,
    new Set(e.declared.filter((d) => d.type !== 'requires').map((d) => d.target))]));
  for (const [a, targets] of links) {
    for (const b of targets) {
      if (a !== b && links.get(b)?.has(a)) {
        const [x, y] = a < b ? [a, b] : [b, a];
        out.set(`${x}\u0000${y}`, [x, y]);
      }
    }
  }
  return [...out.values()].sort((p, q) => p[0].localeCompare(q[0]) || p[1].localeCompare(q[1]));
}

/**
 * The renderer a bespoke plate draws with, read from its code (`mode: '...'` in its plate.ts) and
 * set on its entry: never authored twice, and an entry that states another one is refused.
 */
export function plateMode(e, source, errors) {
  const m = /^\s*mode:\s*'([a-z0-9]+)'/m.exec(source);
  if (!m) return;
  if (e.mode && e.mode !== m[1]) errors.push(`${e.file}: mode ${e.mode}, but its plate.ts draws in ${m[1]}`);
  e.mode = m[1];
}

/** First segments of the site's routes (src/core/route.ts): no facet may take one. */
export const RESERVED_ROUTES = ['p', 'c', 'lab', 'flow', 'book', 'workflow', 'mcp', 'ide', 'graph', 'sources', 'coverage', 'collection'];

/**
 * The derived facets (`from:` in catalogue/facets.yaml): a facet whose members are computed from
 * data the collection already owns, never tagged. `served-tools` is every live entry that a served
 * MCP tool belongs to, by the link of the capability matrix's mcp-tool column
 * (scripts/lib/algorithm-tools.mjs): a Rhai package's cell.origin.path, a Rust kernel's catalogue.
 * `complete` is every live entry that owes no part (config/algorithm-completeness.yaml, which
 * `algo complete` holds to the tree; rule project.algorithm-complete).
 */
export const DERIVED_FACETS = ['served-tools', 'complete'];

/** The live entries that owe nothing; none when there is no list to say so. */
function completeOf(dir, live) {
  const file = join(dir, '..', 'config/algorithm-completeness.yaml');
  if (!existsSync(file)) return [];
  const owed = parseYaml(readFileSync(file, 'utf8'))?.owed ?? {};
  return live.filter((id) => !owed[id]);
}

/**
 * Facets (catalogue/facets.yaml): sections of the collection across its wings, at the route
 * #/<id>. A tag facet's members are the entries carrying its tag; a facet that names a `mode` also
 * refuses a plate drawn in that mode without its tag, so a new 3D plate cannot be left out of the
 * 3D section. A derived facet (`from:` one of DERIVED_FACETS) computes its members, and carries
 * each member's MCP tools. A facet that is neither, or both, is refused. Members are never listed.
 */
export function loadFacets(dir, entries, reserved, code, errors, capabilities = []) {
  const file = join(dir, 'facets.yaml');
  if (!existsSync(file)) return [];
  const doc = readYaml(file, errors);
  const out = [];
  const seen = new Set();
  for (const [i, f] of (Array.isArray(doc?.facets) ? doc.facets : []).entries()) {
    const at = `catalogue/facets.yaml facets[${i}]`;
    if (!ID.test(String(f?.id ?? ''))) { errors.push(`${at}: id ${f?.id} must match ${ID}`); continue; }
    if (seen.has(f.id)) errors.push(`${at}: duplicate id ${f.id}`);
    seen.add(f.id);
    if (reserved.includes(f.id)) errors.push(`${at}: id ${f.id} is already a route of the site`);
    if (f.from !== undefined) {
      if (!f.title || !f.summary) { errors.push(`${at}: title and summary are required`); continue; }
      if (f.tag !== undefined || f.mode !== undefined) {
        errors.push(`${at}: a derived facet (from: ${f.from}) computes its members, so it names no tag and no mode`);
        continue;
      }
      if (!DERIVED_FACETS.includes(f.from)) {
        errors.push(`${at}: from ${f.from} is not a derived facet (${DERIVED_FACETS.join(', ')})`);
        continue;
      }
      const live = entries.filter((e) => e.status === 'live').map((e) => e.id);
      if (f.from === 'complete') {
        const members = completeOf(dir, live);
        if (code && !members.length) errors.push(`${at}: no live entry is complete`);
        out.push({ id: f.id, title: f.title, summary: f.summary, from: f.from, modes: [], entries: members });
        continue;
      }
      const tools = entryTools(live, capabilities);
      const members = live.filter((id) => tools.has(id));
      if (code && !members.length) errors.push(`${at}: no live entry has a served MCP tool`);
      out.push({ id: f.id, title: f.title, summary: f.summary, from: f.from, modes: [], entries: members,
        tools: Object.fromEntries(members.map((id) => [id, tools.get(id)])) });
      continue;
    }
    if (f.tag === undefined) {
      errors.push(`${at}: a facet names a tag (its members carry it) or from: ${DERIVED_FACETS.join(' | ')} (its members are derived), and this one names neither`);
      continue;
    }
    if (!f.title || !f.summary || !f.tag) { errors.push(`${at}: title, summary and tag are required`); continue; }
    const modes = [f.mode ?? []].flat();
    if (!modes.every((m) => MODES.includes(m))) errors.push(`${at}: mode must be one of ${MODES.join(', ')}`);
    const members = entries.filter((e) => e.tags.includes(f.tag));
    if (!members.length) errors.push(`${at}: no entry carries the tag ${f.tag}`);
    for (const e of entries) {
      for (const t of e.tags) {
        if (t !== f.tag && t.toLowerCase() === String(f.tag).toLowerCase()) {
          errors.push(`${e.file}: the tag ${t} is written ${f.tag}, or the facet ${f.id} leaves the entry out`);
        }
      }
    }
    if (code) {
      for (const e of entries) {
        if (modes.includes(e.mode) && !e.tags.includes(f.tag)) {
          errors.push(`${e.file}: its plate draws in ${e.mode}, so it carries the tag ${f.tag} and belongs to the facet ${f.id}`);
        }
      }
    }
    out.push({ id: f.id, title: f.title, summary: f.summary, tag: f.tag, modes,
      entries: members.map((e) => e.id) });
  }
  return out;
}

/** The manifest of the runtime's capabilities, written by `algoglyph capabilities export`. */
export const CAPABILITIES = 'public/capabilities.json';
/** The manifest's shape (crates/algoglyph-runtime, MANIFEST_SCHEMA). */
export const CAPABILITIES_SCHEMA = 'algoglyph.capabilities/v1';

/** The manifest's capabilities by id; a missing or malformed manifest is an error when needed. */
export function readCapabilities(file, errors, needed) {
  const out = new Map();
  if (!existsSync(file)) {
    if (needed) errors.push(`${CAPABILITIES} is missing; run \`just capabilities\``);
    return out;
  }
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, 'utf8'));
  } catch (e) {
    errors.push(`${CAPABILITIES}: not JSON (${e.message})`);
    return out;
  }
  if (doc?.schema !== CAPABILITIES_SCHEMA) {
    errors.push(`${CAPABILITIES}: schema ${doc?.schema ?? '(none)'} is not ${CAPABILITIES_SCHEMA}`);
    return out;
  }
  for (const c of Array.isArray(doc.capabilities) ? doc.capabilities : []) {
    if (typeof c?.id !== 'string' || !Number.isInteger(c?.contract_version)) {
      errors.push(`${CAPABILITIES}: a capability without an id and an integer contract_version`);
      continue;
    }
    out.set(c.id, c);
  }
  return out;
}

/**
 * An entry names the capability its plate computes with, and in `also_calls` any other the plate
 * calls; in `also_served` one that computes the entry although its plate does not call it. The manifest the runtime writes (`just capabilities`) must hold each and list the entry
 * back, and every entry the manifest lists must name it.
 */
export function checkCapabilities(entries, capabilities, errors) {
  const named = (e) => [e.capability, ...(e.also_calls ?? []), ...(e.also_served ?? [])].filter(Boolean);
  for (const e of entries) {
    if (e.also_calls?.length && !e.capability) errors.push(`${e.file}: also_calls needs a capability to stand beside`);
    for (const id of named(e)) {
      const c = capabilities.get(id);
      if (!c) errors.push(`${e.file}: capability ${id} is not in ${CAPABILITIES}; run \`just capabilities\``);
      else if (!(c.catalogue ?? []).includes(e.id)) errors.push(`${e.file}: ${CAPABILITIES} does not list ${e.id} under ${id}`);
    }
  }
  for (const [id, c] of capabilities) {
    for (const listed of c.catalogue ?? []) {
      if (!entries.some((e) => e.id === listed && named(e).includes(id))) {
        errors.push(`${CAPABILITIES}: ${id} lists ${listed}, whose entry does not name it as its capability`);
      }
    }
  }
}

/**
 * Whether the tests name an entry: its plate's folder, a kernel path that begins with its id, or a
 * `describe` of it. The text is read once into sets: asked entry by entry it was several megabytes
 * read thousands of times, most of what loading the catalogue cost.
 */
export function testMentions(text) {
  const all = (re) => new Set([...text.matchAll(re)].map((m) => m[1]));
  const plates = new Set([...all(/algorithms\/(?=([a-z0-9-]+)\/plate\/)/g), ...all(/plates\/(?=([a-z0-9-]+)\/)/g)]);
  const described = all(/describe\(['"`]([a-z0-9-]+)[:'"` ]/g);
  // kernels/<engine>/<id>: a longer name counts for every id it begins with
  const kernels = new Set();
  for (const path of all(/kernels\/(?=([a-z0-9-]+\/[a-z0-9-]+))/g)) {
    for (let i = path.indexOf('/') + 2; i <= path.length; i++) kernels.add(path.slice(0, i));
  }
  return (engine, id) => plates.has(id) || described.has(id) || kernels.has(`${engine}/${id}`);
}

export function loadCatalogue(root, { code = true } = {}) {
  const errors = [];
  const dir = join(root, 'catalogue');
  const tax = readYaml(join(dir, 'taxonomy.yaml'), errors);
  const labsDoc = readYaml(join(dir, 'labs.yaml'), errors);
  const sourcesDoc = readYaml(join(dir, 'sources.yaml'), errors);
  const { byPath, leaves } = walkTaxonomy(tax.nodes, errors);
  const schema = loadSchema(join(dir, 'schema/entry.yaml'));
  const relationsDoc = readYaml(join(dir, 'relations.yaml'), errors);
  const relTypes = new Map((relationsDoc.types ?? []).map((t) => [t.id, t]));
  for (const t of relTypes.values()) {
    if (t.inverse && relTypes.has(t.inverse)) errors.push(`relations.yaml ${t.id}: inverse ${t.inverse} must be a derived name, not a declarable type`);
    if (t.symmetric && t.inverse) errors.push(`relations.yaml ${t.id}: a symmetric type has no inverse`);
  }
  const pendingRefs = [];

  const sources = new Map();
  for (const s of sourcesDoc.sources ?? []) {
    if (!ID.test(String(s.id ?? ''))) errors.push(`sources.yaml: id ${s.id} must match ${ID}`);
    else if (sources.has(s.id)) errors.push(`sources.yaml: duplicate id ${s.id}`);
    else sources.set(s.id, s);
  }
  const labs = new Map();
  for (const l of labsDoc.labs ?? []) {
    if (!ID.test(String(l.id ?? ''))) { errors.push(`labs.yaml: id ${l.id} must match ${ID}`); continue; }
    if (labs.has(l.id)) errors.push(`labs.yaml: duplicate id ${l.id}`);
    if (!ENGINES.includes(l.engine) || l.engine === 'custom') {
      errors.push(`labs.yaml ${l.id}: engine must be one of ${ENGINES.slice(1).join(', ')}`);
    }
    if (!l.title || !l.summary) errors.push(`labs.yaml ${l.id}: title and summary are required`);
    labs.set(l.id, { ...l, entries: [] });
  }

  const terms = privateTerms().map((t) => t.toLowerCase());
  const entries = [];
  // the entries: catalogue/entries/<id>.md, and algorithms/<id>/README.md (ADR 0021)
  const files = [
    ...list(join(dir, 'entries'), (_, f) => f.endsWith('.md')).map((f) => ({ id: basename(f, '.md'), rel: `catalogue/entries/${f}` })),
    ...folderEntries(root)];
  const seenAt = new Map();
  for (const { id, rel } of files) {
    if (seenAt.has(id)) { errors.push(`${rel}: ${seenAt.get(id)} is the same entry; an id lives in one place`); continue; }
    seenAt.set(id, rel);
    const file = join(root, rel);
    const text = readFileSync(file, 'utf8');
    const split = splitFrontMatter(text);
    if (!split) { errors.push(`${rel}: no front matter`); continue; }
    let fm;
    try {
      fm = parseYaml(split.head) ?? {};
    } catch (e) {
      errors.push(`${rel}: ${e.message.split('\n')[0]}`);
      continue;
    }
    const err = (m) => errors.push(`${rel}: ${m}`);
    // the shape is the schema's (catalogue/schema/entry.yaml); the checks below are semantics
    const shapeErrors = [];
    const refs = [];
    check(fm, { type: 'map', fields: schema.fields }, '', shapeErrors, refs);
    for (const e of shapeErrors) err(e);
    for (const r of refs) pendingRefs.push({ ...r, rel, from: id });
    if (fm.id !== id) err(`id ${fm.id} must equal the ${rel.startsWith('algorithms/') ? 'folder' : 'file'} name ${id}`);
    const leaf = String(fm.taxonomy ?? '');
    if (!byPath.has(leaf)) err(`taxonomy ${leaf || '(missing)'} is not a node of taxonomy.yaml`);
    else if (!leaves.includes(leaf)) err(`taxonomy ${leaf} is not a leaf`);
    if (!Array.isArray(fm.tags) || fm.tags.length === 0) err('tags: at least one');
    for (const l of fm.labs ?? []) {
      const lab = labs.get(l);
      if (!lab) err(`lab ${l} is not declared in labs.yaml`);
      else if (lab.engine !== fm.engine) err(`lab ${l} runs engine ${lab.engine}, not ${fm.engine}`);
      else lab.entries.push(id);
    }
    const cites = (fm.sources ?? []).map((s) => (typeof s === 'string' ? { id: s } : s));
    for (const s of cites) if (!sources.has(s.id)) err(`source ${s.id} is not declared in sources.yaml`);
    const paras = paragraphs(withoutRegion(split.body));
    const summary = paras[0] ?? '';
    if (summary.length < 20) err('the body must open with a summary of at least 20 characters');
    if (fm.status === 'live' && paras.length < 2) err('a live entry needs reading notes after its summary');
    for (const m of claimErrors(fm.claims ?? [])) err(m);
    for (const m of dataErrors(fm.data ?? [])) err(m);
    const lower = text.toLowerCase();
    for (const [re, what] of LOCATORS) if (re.test(text)) err(`carries ${what}; this tree is public`);
    for (const t of terms) if (lower.includes(t)) err('names a term of the private deny-list; this tree is public');
    entries.push({
      id, title: fm.title, status: fm.status, engine: fm.engine, mode: fm.mode ?? null,
      taxonomy: leaf, path: leaf.split('/'), labs: fm.labs ?? [], sources: cites,
      tags: fm.tags ?? [], complexity: fm.complexity ?? '', interaction: fm.interaction ?? '',
      motivation: fm.motivation ?? '', order: Number.isFinite(fm.order) ? fm.order : null,
      capability: fm.capability ?? null,
      ...(fm.also_calls ? { also_calls: fm.also_calls } : {}),
      ...(fm.also_served ? { also_served: fm.also_served } : {}),
      aliases: fm.aliases ?? [], pedagogy: fm.pedagogy ?? null, algorithm: fm.algorithm ?? null,
      bounds: fm.bounds ?? null, experiments: fm.experiments ?? [], claims: fm.claims ?? [], data: fm.data ?? [],
      declared: [
        ...(fm.related ?? []).map((t) => ({ type: 'related_to', target: t, reason: '' })),
        ...(fm.relations ?? []).map((r) => ({ type: r.type, target: r.target, reason: r.reason ?? '' })),
        ...(fm.pedagogy?.prerequisites ?? []).map((t) => ({ type: 'requires', target: t, reason: '' })),
      ],
      related: Array.isArray(fm.related) ? fm.related : [],
      summary, notes: paras.slice(1), file: rel,
    });
  }

  // runtime capabilities (crates/algoglyph-runtime): the manifest is a build artefact of the tree's
  // code, so, like the live-and-code check, it is judged only when the code is (`code: false`
  // reads a catalogue alone); it is still read when present, for the model
  const capabilities = readCapabilities(join(root, CAPABILITIES), code ? errors : [],
    code && entries.some((e) => e.capability));
  if (code) checkCapabilities(entries, capabilities, errors);

  // source inventories (ADR 0028): each row's entry exists, and cites its source with the section
  const inventories = loadInventories(root, entries, sources, errors);

  // references the schema saw, resolved now that every entry is known
  const known = new Set(entries.map((e) => e.id));
  for (const r of pendingRefs) {
    if (r.type === 'entry' && !known.has(r.value)) errors.push(`${r.rel}: ${r.path}: ${r.value} is not an entry`);
    if (r.type === 'relation' && !relTypes.has(r.value)) errors.push(`${r.rel}: ${r.path}: ${r.value} is not a relation type of relations.yaml`);
    if (r.type === 'entry' && r.value === r.from) errors.push(`${r.rel}: ${r.path}: an entry does not relate to itself`);
  }
  for (const [a, b] of twoSidedPairs(entries)) {
    errors.push(`relations: ${a} and ${b} each declare the other; a link is declared once and its reverse derived (node scripts/relations-one-side.mjs)`);
  }
  // typed edges: declared once, the inverse derived from the relation table
  const edges = [];
  for (const e of entries) {
    for (const d of e.declared) {
      const t = relTypes.get(d.type);
      if (!t || !known.has(d.target) || d.target === e.id) continue;
      // a type whose content is its reason (analogue_of: the renaming) is refused without one
      if (t.needs_reason && !String(d.reason ?? '').trim()) errors.push(`${e.file}: ${d.type} needs a reason (the mapping), relation to ${d.target}`);
      edges.push({ from: e.id, to: d.target, type: d.type, title: t.title, reason: d.reason, derived: false });
      edges.push({ from: d.target, to: e.id, type: t.symmetric ? d.type : (t.inverse ?? `${d.type}-of`),
        title: t.inverse_title ?? t.title, reason: d.reason, derived: true });
    }
  }
  // a relation that must be acyclic (a learner cannot need A before B before A)
  for (const t of relTypes.values()) {
    if (!t.acyclic) continue;
    const next = new Map();
    for (const x of edges) if (x.type === t.id && !x.derived) (next.get(x.from) ?? next.set(x.from, []).get(x.from)).push(x.to);
    const state = new Map();
    const visit = (v, path) => {
      if (state.get(v) === 1) { errors.push(`relations: ${t.id} forms a cycle ${[...path, v].join(' -> ')}`); return; }
      if (state.get(v) === 2) return;
      state.set(v, 1);
      for (const w of next.get(v) ?? []) visit(w, [...path, v]);
      state.set(v, 2);
    };
    for (const v of next.keys()) visit(v, []);
  }
  // one edge per (from, to, type): a link declared on both sides, or declared and derived, is one
  const seen = new Map();
  for (const x of edges) {
    const key = `${x.from}\u0000${x.to}\u0000${x.type}`;
    const had = seen.get(key);
    if (!had || (had.derived && !x.derived)) seen.set(key, x);
  }
  const unique = [...seen.values()].sort((x, y) => x.from.localeCompare(y.from) || x.type.localeCompare(y.type) || x.to.localeCompare(y.to));
  for (const e of entries) {
    e.links = unique.filter((x) => x.from === e.id).map(({ from: _f, ...x }) => x);
    delete e.declared;
  }

  // links are declared one way; the reverse is derived, never authored
  const ids = new Set(entries.map((e) => e.id));
  for (const e of entries) {
    for (const r of e.related) if (!ids.has(r)) errors.push(`${e.file}: related ${r} is not an entry`);
    e.backlinks = [];
  }
  for (const e of entries) for (const r of e.related) entries.find((x) => x.id === r)?.backlinks.push(e.id);

  // numbering: taxonomy order of the leaf, then the entry's order, then its title
  const leafRank = new Map(leaves.map((l, i) => [l, i]));
  entries.sort((a, b) => (leafRank.get(a.taxonomy) ?? 1e9) - (leafRank.get(b.taxonomy) ?? 1e9)
    || (a.order ?? 1e9) - (b.order ?? 1e9) || a.title.localeCompare(b.title));
  const width = Math.max(2, String(entries.length).length);
  entries.forEach((e, i) => { e.no = String(i + 1).padStart(width, '0'); });

  // entry id -> { sidecar, adapter, kernel }: an entry with no kernel file, played by an adapter
  const backed = new Map();
  let sidecarFiles = [];
  if (code) {
    const found = discoverCode(root, errors);
    const byId = new Map(entries.map((e) => [e.id, e]));
    sidecarFiles = found.sidecarFiles;
    const perEntry = new Map();
    for (const r of found.sidecars) perEntry.set(r.id, [...(perEntry.get(r.id) ?? []), r]);
    for (const [id, rs] of perEntry) {
      // one record plays an entry; several only describe an entry whose own code plays
      if (rs.length > 1 && !rs.every((r) => r.existing)) {
        errors.push(`${rs[0].sidecar}: ${id} has ${rs.length} records (${rs.map((r) => r.kernel).join(', ')}); `
          + 'an entry is played by one kernel, unless every record says existing: true');
      }
    }
    for (const r of found.sidecars) {
      const e = byId.get(r.id);
      const what = `${r.sidecar}: ${r.id} -> kernel ${r.kernel}`;
      if (!e) { errors.push(`${what}: no catalogue entry catalogue/entries/${r.id}.md or algorithms/${r.id}/README.md`); continue; }
      if (!r.meta) {
        errors.push(`${what}: ${r.manifest} lists no kernel ${r.kernel}`);
        continue;
      }
      // max_n: the largest n the kernel plays at, measured (test/sorting-max-n.test.ts --write)
      // on the kernel's source; a changed kernel needs a new measurement
      if (r.maxN !== undefined || r.maxNOf !== undefined) {
        if (!Number.isInteger(r.maxN) || r.maxN < 8 || r.maxN % 8 !== 0) {
          errors.push(`${what}: max_n must be a multiple of 8 from 8 up, measured with max_n_of`);
        } else if (r.maxNOf !== r.meta.source) {
          errors.push(`${what}: max_n ${r.maxN} was measured on source ${r.maxNOf}, the kernel is now `
            + `${r.meta.source} (${r.manifest}); re-measure: ALGOGLYPH_MAX_N=<out> ALGOGLYPH_MAX_N_WRITE=1 `
            + 'npx vitest run test/sorting-max-n.test.ts');
        }
      }
      // options: constants of the kernel the plate tunes; only a record whose kernel plays has them
      const plays = !r.existing && SIDECAR_ENGINES.includes(r.engine);
      if (r.options !== undefined && !plays) {
        errors.push(`${what}: options on a record whose kernel does not play its entry `
          + `(${r.existing ? "existing: its entry's own code plays" : `engine ${r.engine} has no adapter`})`);
      }
      // aux_scale: own, when the auxiliary row holds no keys (bits, positions), so it has its own scale
      if (r.auxScale !== undefined && (r.auxScale !== 'own' || !plays)) {
        errors.push(`${what}: aux_scale is only ever own, on a record whose kernel plays its entry`);
      }
      r.opts = plays ? sidecarOptions(r.options, r.meta.options ?? [], what, errors) : [];
      if (r.inPlace !== undefined && r.inPlace !== r.meta.in_place) {
        errors.push(`${what}: in_place ${r.inPlace}, but the kernel declares in_place ${r.meta.in_place}`);
      }
      if (e.tags.includes('in-place') !== r.meta.in_place) {
        errors.push(`${e.file}: ${e.tags.includes('in-place') ? 'tagged' : 'not tagged'} in-place, but `
          + `its kernel ${r.kernel} declares in_place ${r.meta.in_place} (${r.manifest})`);
      }
      if (!r.existing && e.tags.includes('stable') && r.meta.stable !== 'yes') {
        errors.push(`${e.file}: tagged stable, but its kernel ${r.kernel} declares stable ${r.meta.stable}`);
      }
      if (r.engine !== e.engine) {
        errors.push(`${what} runs engine ${r.engine}, but ${e.file} names engine ${e.engine}`);
        continue;
      }
      if (r.existing) {
        const own = e.engine === 'custom' ? found.plates.includes(e.id)
          : found.kernels.some((k) => k.id === e.id && k.engine === e.engine);
        if (!own) {
          errors.push(`${what}: existing: true, but ${e.engine === 'custom' ? `src/plates/${e.id}/plate.ts`
            : `src/kernels/${e.engine}/${e.id}.ts`} does not exist; existing means the entry's own code plays`);
        }
      }
      // a record of another engine describes its entry; only an adapter's engine is played
      if (!SIDECAR_ENGINES.includes(r.engine)) continue;
      if (found.kernels.some((k) => k.id === e.id && k.engine === e.engine)) {
        // `existing: true`: the entry predates the sidecar and keeps its own kernel
        if (!r.existing) {
          errors.push(`${what}: src/kernels/${e.engine}/${e.id}.ts implements ${e.id} too; `
            + 'one implementation per entry (delete the file, or mark the record existing)');
        }
        continue;
      }
      const prev = backed.get(e.id);
      if (prev && prev.sidecar !== r.sidecar) {
        errors.push(`${e.file}: mapped by both ${prev.sidecar} and ${r.sidecar}; `
          + 'one implementation per entry');
      } else if (!prev) {
        backed.set(e.id, { sidecar: r.sidecar, adapter: r.adapter, kernel: r.kernel,
          ...(Number.isInteger(r.maxN) ? { maxN: r.maxN } : {}),
          ...(r.auxScale === 'own' ? { auxOwnScale: true } : {}),
          ...(r.opts.length ? { options: r.opts } : {}) });
      }
    }
    for (const e of entries) {
      const plate = found.plates.includes(e.id);
      const kernel = found.kernels.find((k) => k.id === e.id);
      const has = e.engine === 'custom' ? plate
        : Boolean(kernel && kernel.engine === e.engine) || backed.has(e.id);
      e.implemented = has;
      if (e.status === 'live' && !has) {
        const unmapped = sidecarFiles.length && SIDECAR_ENGINES.includes(e.engine)
          ? ` and no ${sidecarFiles.join(', ')} maps it` : '';
        errors.push(`${e.file}: live, but ${e.engine === 'custom' ? `algorithms/${e.id}/plate/plate.ts (or src/plates/${e.id}/plate.ts)`
          : `src/kernels/${e.engine}/${e.id}.ts`} does not exist${unmapped}`);
      }
      // a sidecar mapping allows `live` and does not demand it: the plate is promoted by hand
      if (e.status === 'planned' && (plate || kernel)) {
        errors.push(`${e.file}: planned, but its code exists; mark it live`);
      }
      if (e.status === 'live' && e.engine !== 'custom' && !found.engines.includes(e.engine)) {
        errors.push(`${e.file}: engine ${e.engine} has no src/engines/${e.engine}/index.ts`);
      }
    }
    for (const p of found.plates) {
      const at = found.plateFiles[p].replace(/\/plate\.ts$/, '');
      if (!byId.has(p)) errors.push(`${at}: no catalogue entry ${p}`);
      else if (byId.get(p).engine !== 'custom') errors.push(`${at}: entry names engine ${byId.get(p).engine}`);
      else plateMode(byId.get(p), readFileSync(join(root, found.plateFiles[p]), 'utf8'), errors);
    }
    for (const k of found.kernels) {
      const e = byId.get(k.id);
      if (!e) errors.push(`src/kernels/${k.engine}/${k.id}.ts: no catalogue entry ${k.id}`);
      else if (e.engine !== k.engine) errors.push(`src/kernels/${k.engine}/${k.id}.ts: entry names engine ${e.engine}`);
    }
  }
  for (const [id, lab] of labs) if (lab.entries.length < LAB_MIN) {
    errors.push(`labs.yaml ${id}: a lab compares at least ${LAB_MIN} entries, it has ${lab.entries.length}`);
  }

  // evidence (ADR 0005 §3): derived from code and tests, never authored. `tested` is the engine's
  // harness (one test over every live kernel of the engine) or a unit test that imports the plate
  const testDir = join(root, 'test');
  const testText = existsSync(testDir) ? list(testDir, (_, f) => f.endsWith('.ts'))
    .map((f) => readFileSync(join(testDir, f), 'utf8')).join('\n') : '';
  const named = testMentions(testText);
  // a folder's own tests (algorithms/<id>/tests, ADR 0021) test it by where they are
  const folderTested = (id) => {
    const t = join(root, 'algorithms', id, 'tests');
    return existsSync(t) && readdirSync(t, { recursive: true }).some((f) => String(f).endsWith('.test.ts'));
  };
  // a plate built from shared code (src/plates/_shared/<module>) is tested by a test that imports
  // the very modules its plate.ts imports, as binary-search is through sorted-search/search; a
  // shared view (the drawing wrapper every such plate uses) proves no algorithm, so it is not one
  const sharedTested = (id) => {
    const plate = [join(root, 'src', 'plates', id, 'plate.ts'), join(root, 'algorithms', id, 'plate', 'plate.ts')].find(existsSync);
    if (!plate) return false;
    const shared = [...readFileSync(plate, 'utf8').matchAll(/from '(?:\.\.\/|\.\.\/\.\.\/\.\.\/src\/plates\/)(_shared\/[^']+)'/g)]
      .map((m) => `plates/${m[1]}'`);
    return shared.some((path) => testText.includes(path) && !path.endsWith("/view'"));
  };
  const claimsInstrument = existsSync(join(testDir, 'claims.test.ts'));
  for (const e of entries) {
    const implemented = Boolean(e.implemented);
    const harness = e.engine !== 'custom' && existsSync(join(testDir, `kernels-${e.engine}.test.ts`));
    const unit = named(e.engine, e.id) || sharedTested(e.id) || folderTested(e.id);
    e.evidence = { implemented, tested: implemented && (harness || unit) ? (harness ? 'harness' : 'unit') : null };
    // a claim is checked by one instrument for every entry (ADR 0007); its verdict is that test's
    e.evidence.claims = e.claims.length ? { declared: e.claims.length, instrument: claimsInstrument ? 'test/claims.test.ts' : null } : null;
    if (code && e.claims.length && !claimsInstrument) errors.push(`${e.file}: declares claims, but test/claims.test.ts, the instrument that checks them, is missing`);
    delete e.implemented;
    // a live entry is an experiment someone runs: it is tested, or it is refused (the owner,
    // 2026-11-12: every experiment standalone and tested, validated, verified, enforced)
    // (a live entry with no code is already refused as such; its missing test is the same gap)
    if (e.status === 'live' && implemented && !e.evidence.tested) {
      errors.push(`${e.file}: live, but no test names it (a test in algorithms/${e.id}/tests, a describe('${e.id}'), an import of algorithms/${e.id}/plate/, plates/${e.id}/ or kernels/${e.engine}/${e.id}, or the engine harness test/kernels-${e.engine}.test.ts)`);
    }
    // maturity: each profile needs the ones before it; the first one missing is the next gap
    const documented = documentedGaps(e).length === 0;
    const steps = [['catalogued', true], ['documented', documented], ['implemented', implemented], ['tested', Boolean(e.evidence.tested)]];
    const reached = [];
    for (const [name, ok] of steps) { if (!ok) break; reached.push(name); }
    e.maturity = { reached, next: steps.find(([, ok]) => !ok)?.[0] ?? null };
  }

  // a finished wing (catalogue/maturity.yaml, ADR 0006 §4): its article wave has landed, so every
  // live entry in it is documented, and a new or edited one below that is refused here
  const maturityDoc = existsSync(join(dir, 'maturity.yaml')) ? readYaml(join(dir, 'maturity.yaml'), errors) : {};
  const wings = new Set([...byPath.entries()].filter(([, n]) => n.depth === 1).map(([k]) => k));
  for (const w of maturityDoc.documented ?? []) {
    if (!wings.has(w)) { errors.push(`catalogue/maturity.yaml: documented names ${w}, which is not a wing of taxonomy.yaml`); continue; }
    for (const e of entries) {
      if (e.path[0] !== w || e.status !== 'live') continue;
      // the maturity profile's own rule (documentedGaps); the gate also runs without code, where
      // the profile (which needs the implemented and tested evidence) is not derived
      const missing = documentedGaps(e);
      if (missing.length) errors.push(`${e.file}: live in ${w}, a documented wing (catalogue/maturity.yaml), but missing ${missing.join(', ')}`);
    }
  }

  // the tree, with counts rolled up from the leaves
  const count = new Map([...byPath.keys()].map((k) => [k, { live: 0, planned: 0 }]));
  for (const e of entries) {
    for (let d = 1; d <= e.path.length; d++) {
      const c = count.get(e.path.slice(0, d).join('/'));
      if (c) c[e.status] += 1;
    }
  }
  const nodes = [...byPath.entries()].map(([key, n]) => ({ key, ...n, ...count.get(key) }));
  // the shape of the collection (ADR 0020): every wing between the bounds of config/catalogue.yaml
  const shapeRead = loadShape(root);
  errors.push(...shapeRead.errors);
  if (shapeRead.shape) errors.push(...wingSizeErrors(nodes, shapeRead.shape.wing));
  // figure occurrences (ADR 0009): derived after the evidence, which decides what is routed
  for (const e of entries) e.figures = [];
  const figures = loadFigures(root, { entries, sources, errors, reserved: RESERVED_ROUTES });
  const facets = loadFacets(dir, entries, [...RESERVED_ROUTES, ...figures.collections.map((c) => c.id)], code, errors,
    [...capabilities.values()]);
  // what each plate takes from its reader, derived by running it (catalogue/inputs.json, #69). Its
  // refusals are a list of their own: the run that derives the file loads this catalogue first, so a
  // plate without a record yet stops `npm run catalogue`, never the build that would derive it
  const records = readInputs(root);
  const inputs = code ? inputErrors(entries, records) : [];
  for (const e of entries) e.inputs = (Object.hasOwn(records, e.id) && records[e.id]) || null;
  return {
    errors,
    inputErrors: inputs,
    model: {
      labMin: LAB_MIN,
      shape: shapeRead.shape,
      // the entries a Lean 4 file backs: algorithms/<id>/algorithm.lean (ADR 0020), the path the
      // IDE's Lean 4 tab finds by the entry's id (src/ide/sources.ts); a file that still holds a
      // `sorry` is an open goal, not a backing, so its entry stays in its IR issue until proved
      lean: existsSync(join(root, 'algorithms'))
        ? readdirSync(join(root, 'algorithms')).filter((d) => {
          const file = join(root, 'algorithms', d, 'algorithm.lean');
          return existsSync(file) && leanProved(readFileSync(file, 'utf8'));
        })
        : [],
      // the entries in their own folder, algorithms/<id>/README.md (ADR 0021); the rest are
      // catalogue/entries/<id>.md (the model carries no file paths, the plan derives them)
      inFolder: files.filter((f) => f.rel.startsWith('algorithms/')).map((f) => f.id),
      facets,
      relationTypes: [...relTypes.values()],
      nodes,
      roots: nodes.filter((n) => n.depth === 1).map((n) => n.key),
      entries: entries.map(({ file: _file, ...e }) => e),
      labs: [...labs.values()],
      sources: [...sources.values()],
      inventories,
      sidecar: Object.fromEntries(backed),
      capabilities: [...capabilities.values()].map((c) => ({ id: c.id, contract_version: c.contract_version,
        title: c.title, catalogue: c.catalogue ?? [],
        // the catalogue entry a Rhai package names in its meta() (ADR 0015, ADR 0020)
        ...(c.cell?.origin?.kind === 'rhai' && c.cell.origin.entry ? { rhai: c.cell.origin.entry } : {}) })),
      collections: figures.collections,
      chapters: figures.chapters,
    },
    files: [...(existsSync(join(root, INPUTS_FILE)) ? [join(root, INPUTS_FILE)] : []), join(dir, 'taxonomy.yaml'), join(dir, 'labs.yaml'), join(dir, 'sources.yaml'), join(root, 'config/catalogue.yaml'),
      ...(existsSync(join(root, INVENTORY_DIR)) ? readdirSync(join(root, INVENTORY_DIR)).filter((f) => f.endsWith('.yaml')).map((f) => join(root, INVENTORY_DIR, f)) : []),
      ...(existsSync(join(dir, 'facets.yaml')) ? [join(dir, 'facets.yaml')] : []),
      ...files.map((f) => join(root, f.rel)), ...sidecarFiles.map((f) => join(root, f)),
      ...figures.files, ...(existsSync(join(root, CAPABILITIES)) ? [join(root, CAPABILITIES)] : [])],
  };
}
