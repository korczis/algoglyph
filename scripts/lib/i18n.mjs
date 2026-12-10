// The bilingual documentation of an algorithm package (rule project.bilingual-algorithm-docs).
//
// One locale-neutral model per package, keyed by stable semantic ids:
//   - authored units: prose a person (or an agent, said so) writes in each locale. The pivot
//     locale (en) takes its text from where the text already lives (the Rhai `//!` block, the
//     catalogue entry, the contract, the capability manifest, the contract registry) or, for prose
//     with no other home, from algorithms/<id>/i18n/en.md. Every other locale translates each unit
//     in algorithms/<id>/i18n/<locale>.md and pins the fingerprint of the pivot text it translated:
//     a changed English unit makes its translation stale, by id, never by position.
//   - derived units: the technical reference (parameters, defaults and ranges, output fields,
//     examples, commands, MCP and HTTP names, versions, evidence), computed from the compiled
//     artefacts and rendered with each locale's labels; nobody translates a table.
// The model renders algorithms/<id>/i18n/README.<locale>.md for GitHub; the site's IDE shows the
// same files (src/ide/sources.ts), so GitHub and Pages read one source. Only packages that opt in
// (have an i18n/ folder) are judged; every other package is counted in the ledger as a gap.
// Pure over a repository root, so the self-test plants each defect in a copy.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { PROPERTIES } from '../../src/contract/registry.mjs';
import { entryFiles, entryPathOf } from './contract.mjs';

export const SCHEMA = 'algoglyph.i18n/v1';
export const DOC_SCHEMA = 'algoglyph.i18n-doc/v1';
export const LOCALES = ['en', 'cs'];
export const PIVOT = 'en';
export const GATE = 'scripts/i18n.mjs';
export const RULE_FILE = '.ai/repo/rules/project/bilingual-algorithm-docs.v1.md';
export const SITE = 'https://korczis.github.io/algoglyph/';
export const MANIFEST = 'public/capabilities.json';

/** Every defect class the gate names; the self-test plants each one. */
export const CODES = [
  'bad-frontmatter', 'malformed-body', 'missing-section', 'missing-key', 'orphan-key', 'duplicate-key',
  'untranslated', 'stale-fingerprint', 'broken-link', 'broken-code-example', 'reviewed-without-reviewer',
  'stale-review', 'stale-derived',
];

/** Prose with no other home: authored in the pivot's en.md, translated like any other unit. */
export const EN_AUTHORED = ['motivation', 'steps', 'complexity-interpretation', 'experiment', 'teaching', 'accessibility'];
/** Pedagogy lists whose entry items carry no id: en.md names each item; the text must be the entry's. */
export const ID_LISTS = { objective: 'objectives', misconception: 'misconceptions' };

const FM_KEYS = ['schema', 'id', 'locale', 'provenance', 'translates', 'identical'];
const PROV_KEYS = ['authored_by', 'method', 'review', 'reviewed_by', 'reviewed_at', 'reviewed_digest'];
const METHODS = ['authored', 'machine-translated'];
const REVIEWS = ['draft', 'reviewed'];
/** A reviewer is a named person: a model, an agent or a bot reviewing its own text is not a review. */
const NOT_A_PERSON = /\b(agent|claude|gpt|codex|gemini|llm|model|bot|machine|copilot|ai)\b/i;
// the second segment may carry `_`: a parameter's unit is named by its path (param.max_iterations)
const KEY = /^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9_-]*)?$/;
const FP = /^sha256:[0-9a-f]{16}$/;

const read = (root, p) => readFileSync(join(root, p), 'utf8');
const has = (root, p) => existsSync(join(root, p));
const norm = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
/** The fingerprint of a unit's text: whitespace-folded, so a reflow is not a change of meaning. */
export const fp = (text) => `sha256:${createHash('sha256').update(norm(text)).digest('hex').slice(0, 16)}`;
const err = (out, code, where, message) => out.push({ code, where, message });
export const format = (e) => `[${e.code}] ${e.where}: ${e.message}`;

/** Every algorithm package (algorithms/<id>/algorithm.rhai), found by path. */
export function packages(root) {
  const dir = join(root, 'algorithms');
  return existsSync(dir) ? readdirSync(dir).filter((d) => has(root, `algorithms/${d}/algorithm.rhai`)).sort() : [];
}
/** The packages that opted in: they have an i18n/ folder and are judged strictly. */
export const optedIn = (root) => packages(root).filter((id) => has(root, `algorithms/${id}/i18n`));

/** The `//!` block of a Rhai package: its `# Title`, the summary paragraph and the notes after it. */
export function rhaiDoc(src) {
  const lines = [];
  for (const l of src.split('\n')) {
    if (!l.startsWith('//!')) { if (lines.length) break; continue; }
    lines.push(l.replace(/^\/\/! ?/, ''));
  }
  const title = (lines.find((l) => /^# /.test(l)) ?? '').replace(/^# /, '').trim();
  const paras = lines.filter((l) => !/^# /.test(l)).join('\n').split(/\n\s*\n/).map((p) => p.replace(/\s*\n\s*/g, ' ').trim()).filter(Boolean);
  return { title, summary: paras[0] ?? '', notes: paras.slice(1).join('\n\n') };
}

function frontMatter(text) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(text);
  return m ? { head: m[1], body: m[2] } : null;
}

/** A locale file: its front matter and its units, one `## <semantic-id>` heading each. */
export function parseLocale(text, where, out) {
  const split = frontMatter(text);
  let fm = null;
  if (!split) err(out, 'bad-frontmatter', where, 'no front matter');
  else {
    try { fm = parseYaml(split.head); } catch (e) { err(out, 'bad-frontmatter', where, `front matter is not YAML: ${e.message.split('\n')[0]}`); }
    if (fm !== null && (typeof fm !== 'object' || Array.isArray(fm))) { err(out, 'bad-frontmatter', where, 'front matter is not a map'); fm = null; }
  }
  const units = new Map();
  const body = split ? split.body : text;
  const parts = body.split(/^## /m);
  if (norm(parts[0])) err(out, 'malformed-body', where, 'text before the first `## <id>` heading belongs to no unit');
  for (const part of parts.slice(1)) {
    const nl = part.indexOf('\n');
    const key = (nl < 0 ? part : part.slice(0, nl)).trim();
    const value = nl < 0 ? '' : part.slice(nl + 1).trim();
    if (!KEY.test(key)) { err(out, 'malformed-body', where, `heading "${key}" is not a semantic id (lower-case words, one optional dot; the part after the dot may hold _)`); continue; }
    if (units.has(key)) { err(out, 'duplicate-key', where, `unit ${key} appears twice`); continue; }
    units.set(key, value);
  }
  return { fm, units };
}

function checkFrontMatter(fm, id, locale, where, out) {
  if (!fm) return;
  for (const k of Object.keys(fm)) if (!FM_KEYS.includes(k)) err(out, 'bad-frontmatter', where, `unknown key ${k}`);
  if (fm.schema !== SCHEMA) err(out, 'bad-frontmatter', where, `schema must be ${SCHEMA}`);
  if (fm.id !== id) err(out, 'bad-frontmatter', where, `id must be ${id}, the folder's name`);
  if (fm.locale !== locale) err(out, 'bad-frontmatter', where, `locale must be ${locale}, the file's name`);
  if (locale === PIVOT && fm.translates !== undefined) err(out, 'bad-frontmatter', where, 'the pivot locale translates nothing');
  if (locale !== PIVOT) {
    if (!fm.translates || typeof fm.translates !== 'object' || Array.isArray(fm.translates)) err(out, 'bad-frontmatter', where, 'translates maps each unit to the fingerprint of the English text it translates');
    else for (const [k, v] of Object.entries(fm.translates)) if (!FP.test(String(v))) err(out, 'bad-frontmatter', where, `translates.${k} is not a fingerprint (sha256: and 16 hex digits)`);
  }
  const p = fm.provenance;
  if (!p || typeof p !== 'object') { err(out, 'bad-frontmatter', where, 'provenance is required (authored_by, method, review)'); return; }
  for (const k of Object.keys(p)) if (!PROV_KEYS.includes(k)) err(out, 'bad-frontmatter', where, `unknown provenance key ${k}`);
  if (typeof p.authored_by !== 'string' || !p.authored_by.trim()) err(out, 'bad-frontmatter', where, 'provenance.authored_by names who wrote the text');
  if (!METHODS.includes(p.method)) err(out, 'bad-frontmatter', where, `provenance.method is one of ${METHODS.join(', ')}`);
  if (!REVIEWS.includes(p.review)) err(out, 'bad-frontmatter', where, `provenance.review is one of ${REVIEWS.join(', ')}`);
  if (fm.identical !== undefined && !(Array.isArray(fm.identical) && fm.identical.every((k) => typeof k === 'string'))) err(out, 'bad-frontmatter', where, 'identical is a list of unit ids');
}

/** The digest a review covers: every unit of the file, by id. */
export const unitsDigest = (units) => fp([...units.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}\n${norm(v)}`).join('\n\n'));

function checkReview(fm, units, where, out) {
  const p = fm?.provenance;
  if (!p || p.review !== 'reviewed') return;
  if (typeof p.reviewed_by !== 'string' || !p.reviewed_by.trim() || NOT_A_PERSON.test(p.reviewed_by)) {
    err(out, 'reviewed-without-reviewer', where, `review: reviewed needs reviewed_by, a named person (got ${JSON.stringify(p.reviewed_by ?? null)}); an agent's own text stays draft`);
    return;
  }
  if (!p.reviewed_at) err(out, 'reviewed-without-reviewer', where, 'review: reviewed needs reviewed_at, the date of the review');
  if (p.reviewed_digest !== unitsDigest(units)) err(out, 'stale-review', where, `the text changed after the review: reviewed_digest is ${p.reviewed_digest ?? 'missing'}, the units hash to ${unitsDigest(units)}`);
}

/** The capability of a package in the derived manifest. */
function capabilityOf(manifest, id) {
  return manifest.capabilities.find((c) => c.cell?.origin?.package === id) ?? null;
}

/**
 * The pivot (English) text of every authored unit, from where it already lives, and the derived
 * reference. Returns `{ units: Map<key, {text, from}>, ref, errors }`.
 */
export function sources(root, id, out = []) {
  const units = new Map();
  const put = (key, text, from) => { if (norm(text)) units.set(key, { text: String(text).trim(), from }); };
  const dir = `algorithms/${id}`;
  const doc = rhaiDoc(read(root, `${dir}/algorithm.rhai`));
  put('title', doc.title, `${dir}/algorithm.rhai (# title)`);
  put('summary', doc.summary, `${dir}/algorithm.rhai (summary)`);
  put('explanation', doc.notes, `${dir}/algorithm.rhai (notes)`);
  // the catalogue entry: the folder's README.md once the algorithm is in its folder (ADR 0021),
  // else catalogue/entries/<id>.md; one resolver, the contract's
  const entryPath = entryPathOf(root, id) ?? `catalogue/entries/${id}.md`;
  const entry = has(root, entryPath) ? parseYaml(frontMatter(read(root, entryPath))?.head ?? '') ?? {} : {};
  put('complexity', entry.complexity, `${entryPath} (complexity)`);
  for (const ex of entry.pedagogy?.exercises ?? []) put(`exercise.${ex.id}`, ex.prompt, `${entryPath} (pedagogy.exercises ${ex.id})`);
  const c = entry.contract;
  for (const p of c?.preconditions ?? []) put(`precondition.${p.id}`, p.statement, `${entryPath} (contract.preconditions ${p.id})`);
  for (const pid of c?.properties ?? []) put(`property.${pid}`, PROPERTIES[pid]?.title, `src/contract/registry.mjs (${pid})`);
  put('formal.scope', c?.formal?.scope, `${entryPath} (contract.formal.scope)`);
  const manifest = JSON.parse(read(root, MANIFEST));
  const cap = capabilityOf(manifest, id);
  if (!cap) err(out, 'missing-section', MANIFEST, `no capability for package ${id}: run just capabilities`);
  for (const p of cap?.cell?.params ?? []) put(`param.${p.path}`, p.help, `${dir}/algorithm.rhai (meta params ${p.path})`);
  const compiled = has(root, `${dir}/contract.json`) ? JSON.parse(read(root, `${dir}/contract.json`)) : null;
  const ref = {
    id, capability: cap?.id ?? `algoglyph.${id}`, tool: (cap?.id ?? `algoglyph.${id}`).replaceAll('.', '_'),
    params: (cap?.cell?.params ?? []).map((p) => ({ ...p, schema: cap.input_schema?.properties?.[p.path] ?? {} })),
    outputs: Object.entries(cap?.output_schema?.properties ?? {}).map(([name, s]) => ({ name, schema: s })),
    examples: cap?.examples ?? [], inputSchema: cap?.input_schema ?? null, limits: cap?.limits ?? {},
    capabilities: manifest.capabilities.map((x) => x.id),
    contract: compiled ? { version: compiled.version, digest: compiled.digest, relation: compiled.epistemics?.relation_to_rhai, evidence: compiled.evidence, runtime: compiled.versions?.runtime_crate } : null,
    package: { digest: cap?.cell?.origin?.digest ?? null, version: cap?.contract_version ?? null },
    entryPath,
    entries: new Set(entryFiles(root).keys()),
    entryLists: Object.fromEntries(Object.entries(ID_LISTS).map(([k, f]) => [k, entry.pedagogy?.[f] ?? []])),
  };
  return { units, ref };
}

/** Markdown links, fenced blocks and capability names in a unit's text. */
const linksOf = (t) => [...t.matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)].map((m) => m[1]);
const fencesOf = (t) => [...t.matchAll(/^```([^\n]*)\n([\s\S]*?)^```/gm)].map((m) => ({ info: m[1].trim(), code: m[2] }));

/** A request against the capability's input schema (the subset the manifest uses). */
export function schemaErrors(schema, v, at = 'input') {
  const out = [];
  if (!schema) return out;
  const t = schema.type;
  if (t === 'object') {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return [`${at} is not an object`];
    for (const r of schema.required ?? []) if (!(r in v)) out.push(`${at}.${r} is missing`);
    for (const k of Object.keys(v)) {
      if (schema.properties?.[k]) out.push(...schemaErrors(schema.properties[k], v[k], `${at}.${k}`));
      else if (schema.additionalProperties === false) out.push(`${at}.${k} is not a field of the request`);
    }
  } else if (t === 'array') {
    if (!Array.isArray(v)) return [`${at} is not a list`];
    if (schema.maxItems !== undefined && v.length > schema.maxItems) out.push(`${at} has ${v.length} items, at most ${schema.maxItems}`);
    v.forEach((x, i) => out.push(...schemaErrors(schema.items, x, `${at}[${i}]`)));
  } else if (t === 'integer' && !Number.isInteger(v)) out.push(`${at} is not an integer`);
  else if (t === 'number' && typeof v !== 'number') out.push(`${at} is not a number`);
  else if (t === 'string' && typeof v !== 'string') out.push(`${at} is not text`);
  else if (t === 'boolean' && typeof v !== 'boolean') out.push(`${at} is not a boolean`);
  return out;
}

function checkText(root, id, key, text, ref, where, out) {
  for (const href of linksOf(text)) {
    if (href.startsWith(SITE)) {
      const m = /#\/(?:p|ide)\/([a-z0-9-]+)/.exec(href);
      if (m && !ref.entries.has(m[1])) err(out, 'broken-link', where, `${key}: ${href} names no catalogue entry ${m[1]}`);
    } else if (!/^[a-z][a-z0-9+.-]*:/i.test(href) && !href.startsWith('#')) {
      const target = posix.normalize(posix.join(`algorithms/${id}/i18n`, href.split('#')[0]));
      if (!has(root, target)) err(out, 'broken-link', where, `${key}: ${href} leads to ${target}, which does not exist`);
    }
  }
  for (const f of fencesOf(text)) {
    if (/^json\b/.test(f.info)) {
      let v;
      try { v = JSON.parse(f.code); } catch (e) { err(out, 'broken-code-example', where, `${key}: a json block does not parse: ${e.message}`); continue; }
      if (/\binput\b/.test(f.info)) for (const m of schemaErrors(ref.inputSchema, v)) err(out, 'broken-code-example', where, `${key}: the example request is refused by ${ref.capability}: ${m}`);
    }
  }
  for (const m of text.matchAll(/`[^`\n]*\balgoglyph\.([a-z0-9][a-z0-9.-]*[a-z0-9])\b[^`\n]*`/g)) {
    if (!ref.capabilities.includes(`algoglyph.${m[1]}`)) err(out, 'broken-code-example', where, `${key}: algoglyph.${m[1]} is not a capability the manifest has`);
  }
}

/**
 * Judge one opted-in package: both locale files, their units against the pivot sources, links,
 * code examples, provenance, and the derived documents. Returns `{ errors, model }`; `model` holds
 * the resolved text of every unit in every locale, ready to render.
 */
export function judge(root, id) {
  const out = [];
  const { units: src, ref } = sources(root, id, out);
  const dir = `algorithms/${id}/i18n`;
  const files = {};
  for (const loc of LOCALES) {
    const where = `${dir}/${loc}.md`;
    if (!has(root, where)) { err(out, 'missing-section', where, `the ${loc} locale file is missing: an opted-in package has every locale`); continue; }
    const f = parseLocale(read(root, where), where, out);
    checkFrontMatter(f.fm, id, loc, where, out);
    checkReview(f.fm, f.units, where, out);
    files[loc] = f;
  }
  for (const name of readdirSync(join(root, dir))) {
    if (!/^(README\.[a-z]+\.md|[a-z]+\.md)$/.test(name)) err(out, 'bad-frontmatter', `${dir}/${name}`, 'not a locale file (<locale>.md) nor a derived document (README.<locale>.md)');
    else if (/^[a-z]+\.md$/.test(name) && !LOCALES.includes(name.slice(0, -3))) err(out, 'bad-frontmatter', `${dir}/${name}`, `locale ${name.slice(0, -3)} is not one of ${LOCALES.join(', ')}`);
  }

  // the pivot's own prose, and the ids it gives to the entry's id-less pedagogy items
  const pivot = new Map(src);
  const en = files[PIVOT];
  if (en) {
    for (const k of EN_AUTHORED) {
      if (en.units.has(k) && norm(en.units.get(k))) pivot.set(k, { text: en.units.get(k), from: `${dir}/en.md` });
      else err(out, 'missing-section', `${dir}/en.md`, `section ${k} is required and has no text`);
    }
    for (const [prefix, list] of Object.entries(ref.entryLists)) {
      const named = [...en.units.entries()].filter(([k]) => k.startsWith(`${prefix}.`));
      const matched = new Set();
      for (const [k, v] of named) {
        const at = list.findIndex((item) => norm(item) === norm(v));
        if (at < 0) err(out, 'orphan-key', `${dir}/en.md`, `${k} matches no pedagogy.${ID_LISTS[prefix]} item of ${ref.entryPath}: the entry changed, so name its new text`);
        else { matched.add(at); pivot.set(k, { text: list[at], from: `${ref.entryPath} (pedagogy.${ID_LISTS[prefix]})` }); }
      }
      list.forEach((item, i) => { if (!matched.has(i)) err(out, 'missing-key', `${dir}/en.md`, `pedagogy.${ID_LISTS[prefix]} item "${norm(item).slice(0, 60)}…" has no ${prefix}.<id> unit`); });
    }
    for (const k of en.units.keys()) {
      if (!EN_AUTHORED.includes(k) && !Object.keys(ID_LISTS).some((p) => k.startsWith(`${p}.`))) err(out, 'orphan-key', `${dir}/en.md`, `unit ${k} is not prose en.md owns (its English lives in ${src.get(k)?.from ?? 'no source'})`);
    }
  }

  // every other locale translates every pivot unit, pinned to the fingerprint of its English
  const model = { id, ref, locales: {} };
  model.locales[PIVOT] = { units: new Map([...pivot].map(([k, v]) => [k, v.text])), provenance: en?.fm?.provenance ?? null };
  for (const loc of LOCALES.filter((l) => l !== PIVOT)) {
    const f = files[loc];
    if (!f) continue;
    const where = `${dir}/${loc}.md`;
    const isMap = (v) => v && typeof v === 'object' && !Array.isArray(v);
    const tr = isMap(f.fm?.translates) ? f.fm.translates : {};
    const identical = new Set(Array.isArray(f.fm?.identical) ? f.fm.identical : []);
    for (const [k, v] of pivot) {
      const fixed = !k.includes('.');
      if (!f.units.has(k) || !norm(f.units.get(k))) { err(out, fixed ? 'missing-section' : 'missing-key', where, `${k} has no ${loc} text (its English: ${v.from})`); continue; }
      if (!(k in tr)) err(out, 'missing-key', where, `translates.${k} is missing: pin the fingerprint ${fp(v.text)} of the English it translates`);
      else if (tr[k] !== fp(v.text)) err(out, 'stale-fingerprint', where, `${k} translates English that changed: pinned ${tr[k]}, the English (${v.from}) is now ${fp(v.text)}; re-translate, then pin it`);
      if (norm(f.units.get(k)) === norm(v.text) && !identical.has(k)) err(out, 'untranslated', where, `${k} is the English text, not a translation (list it under identical only when the words are the same in ${loc})`);
    }
    for (const k of f.units.keys()) if (!pivot.has(k)) err(out, 'orphan-key', where, `${k} translates nothing: no English unit has this id`);
    for (const k of Object.keys(tr)) if (!pivot.has(k)) err(out, 'orphan-key', where, `translates.${k} pins a unit that does not exist`);
    model.locales[loc] = { units: f.units, provenance: f.fm?.provenance ?? null };
  }
  for (const loc of LOCALES) {
    for (const [k, v] of model.locales[loc]?.units ?? []) checkText(root, id, k, v, ref, `${dir}/${loc}.md`, out);
  }
  for (const ex of ref.examples) for (const m of schemaErrors(ref.inputSchema, ex.input)) err(out, 'broken-code-example', MANIFEST, `example ${ex.name}: ${m}`);

  // the derived documents, only once the model is whole: no document is rendered from a gap
  const whole = !out.length;
  for (const loc of whole ? LOCALES : []) {
    const where = `${dir}/README.${loc}.md`;
    const want = render(model, loc);
    if (!has(root, where)) err(out, 'stale-derived', where, `missing; run node ${GATE} --write`);
    else if (read(root, where) !== want) err(out, 'stale-derived', where, `differs from what the model renders; run node ${GATE} --write`);
  }
  return { errors: out, model: whole ? model : null };
}

// ---------- rendering: one model, each locale's labels ----------

const plural = (loc, n, [one, few, many]) => (loc === 'cs' ? (n === 1 ? one : n >= 2 && n <= 4 ? few : many) : n === 1 ? one : few);
export const LABELS = {
  en: {
    language: 'Language', self: 'English', other: { cs: 'čeština' }, onSite: 'on the site',
    editNote: 'edit the sources it names, never this file',
    status: { draft: 'Draft', reviewed: 'Reviewed' },
    by: (p) => `${p.method === 'machine-translated' ? 'machine-translated' : 'written'} by ${p.authored_by}`,
    reviewedBy: (p) => `reviewed by ${p.reviewed_by} on ${p.reviewed_at}`, notReviewed: 'not yet reviewed by a person',
    motivation: 'Motivation', explanation: 'How it works', steps: 'Step by step', assumptions: 'Assumptions',
    input: 'Input', output: 'Output', complexity: 'Complexity', objectives: 'Learning objectives',
    misconceptions: 'Common misconceptions', exercises: 'Exercises', breaks: 'The independent oracle names',
    experiment: 'Experiment', oracle: 'What the independent oracle checks', formal: 'Formal verification',
    teaching: 'Teaching notes', accessibility: 'Accessibility', run: 'Run it', evidence: 'Version and evidence',
    th: { param: 'Parameter', type: 'Type', default: 'Default', range: 'Range', meaning: 'Meaning', field: 'Field', where: 'Where', how: 'How', what: 'What', state: 'State' },
    types: { integer: 'integer', number: 'number', string: 'text', boolean: 'yes or no', records: (f) => `list of records (${f})` },
    listOf: { integer: 'list of integers', number: 'list of numbers', string: 'list of texts', boolean: 'list of yes-or-no values' },
    items: ['item', 'items', 'items'], atMost: (n, w) => `at most ${n} ${w}`, from: (a) => `from ${a}`, to: (b) => `to ${b}`,
    example: 'The reference request, as the package runs it', browser: 'Browser', cell: 'a Smart Cell of it', plate: 'its plate', ide: 'its code, docs and contract',
    relation: { 'model-only': 'Lean proves a model of the algorithm, not this Rhai script; the script is conformance-tested against the independent oracle and the reference cases.', bridged: 'A Lean theorem (rhai_refines_model) bridges the model and this Rhai script.', none: 'No formal model.' },
    ev: { contract: 'Contract', package: 'Package', runtime: 'Runtime crate', lean: 'Lean model', tests: 'Tests', e2e: 'Browser audit', gate: 'Gate', translation: 'The prose of this document' },
    sorryFree: 'compiles with no sorry, admit or axiom', leanBy: 'checked by', version: 'version',
  },
  cs: {
    language: 'Jazyk', self: 'čeština', other: { en: 'English' }, onSite: 'na webu',
    status: { draft: 'Koncept', reviewed: 'Zkontrolováno' },
    by: (p) => `${p.method === 'machine-translated' ? 'strojově přeložil' : 'napsal'} ${p.authored_by}`,
    reviewedBy: (p) => `zkontroloval ${p.reviewed_by} dne ${p.reviewed_at}`, notReviewed: 'zatím jej nezkontroloval žádný člověk',
    motivation: 'Proč na tom záleží', explanation: 'Jak to funguje', steps: 'Krok za krokem', assumptions: 'Předpoklady',
    input: 'Vstup', output: 'Výstup', complexity: 'Složitost', objectives: 'Cíle učení',
    misconceptions: 'Časté omyly', exercises: 'Cvičení', breaks: 'Nezávislé orákulum označí',
    experiment: 'Experiment', oracle: 'Co kontroluje nezávislé orákulum', formal: 'Formální ověření',
    teaching: 'Poznámky pro výuku', accessibility: 'Přístupnost', run: 'Spuštění', evidence: 'Verze a doklady',
    th: { param: 'Parametr', type: 'Typ', default: 'Výchozí hodnota', range: 'Rozsah', meaning: 'Význam', field: 'Pole', where: 'Kde', how: 'Jak', what: 'Co', state: 'Stav' },
    types: { integer: 'celé číslo', number: 'číslo', string: 'text', boolean: 'ano, nebo ne', records: (f) => `seznam záznamů (${f})` },
    listOf: { integer: 'seznam celých čísel', number: 'seznam čísel', string: 'seznam textů', boolean: 'seznam logických hodnot' },
    items: ['položka', 'položky', 'položek'], atMost: (n, w) => `nejvýše ${n} ${w}`, from: (a) => `od ${a}`, to: (b) => `do ${b}`,
    example: 'Referenční požadavek, jak jej balíček spouští', browser: 'Prohlížeč', cell: 'jeho Smart Cell', plate: 'jeho tabule', ide: 'jeho kód, dokumentace a kontrakt',
    relation: { 'model-only': 'Lean dokazuje model algoritmu, ne tento skript v Rhai; skript je otestován na shodu s nezávislým orákulem a referenčními případy.', bridged: 'Teorém v Leanu (rhai_refines_model) propojuje model s tímto skriptem v Rhai.', none: 'Formální model chybí.' },
    ev: { contract: 'Kontrakt', package: 'Balíček', runtime: 'Běhové prostředí (crate)', lean: 'Model v Leanu', tests: 'Testy', e2e: 'Audit v prohlížeči', gate: 'Brána', translation: 'Text tohoto dokumentu' },
    sorryFree: 'kompiluje se bez sorry, admit i axiomů', leanBy: 'kontroluje', version: 'verze',
  },
};

/**
 * A schema's type for the reader. The runtime describes a result's scalar leaf as its type or null
 * (one sample cannot prove a field is never absent), so a nullable leaf reads as its type here.
 */
const baseType = (t) => (Array.isArray(t) ? t.filter((x) => x !== 'null').join('|') || 'null' : t);
function typeOf(L, s) {
  const t = baseType(s.type);
  if (t === 'array') {
    const it = s.items ?? {};
    const i = baseType(it.type);
    if (i === 'object') return L.types.records(Object.keys(it.properties ?? {}).join(', '));
    return L.listOf[i] ?? `[${i}]`;
  }
  return L.types[t] ?? t ?? '';
}
function shortValue(L, loc, v) {
  if (Array.isArray(v) && v.length > 6) return `[${v.slice(0, 4).map((x) => JSON.stringify(x)).join(', ')}, … ${v.length} ${plural(loc, v.length, L.items)}]`;
  return JSON.stringify(v).replace(/,/g, ', ');
}
function rangeOf(L, loc, p) {
  const parts = [];
  if (p.min !== undefined) parts.push(L.from(p.min));
  if (p.max !== undefined) parts.push(L.to(p.max));
  if (p.max_items !== undefined) parts.push(L.atMost(p.max_items, plural(loc, p.max_items, L.items)));
  return parts.join(', ');
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const cell = (t) => String(t).replace(/\|/g, '\\|').replace(/\n+/g, ' ');

/** The derived document of one locale: Markdown that GitHub and the site's IDE both render. */
export function render(model, loc) {
  const L = LABELS[loc];
  const { id, ref } = model;
  const u = model.locales[loc].units;
  const prov = model.locales[loc].provenance ?? {};
  const t = (k) => u.get(k) ?? '';
  const line = (k) => norm(t(k));
  const keys = (prefix) => [...model.locales[PIVOT].units.keys()].filter((k) => k.startsWith(`${prefix}.`));
  const other = LOCALES.filter((l) => l !== loc);
  const site = (l) => `${SITE}#/ide/${id}?file=${encodeURIComponent(`algorithms/${id}/i18n/README.${l}.md`)}&lang=${l}`;
  const s = [];
  s.push('---', `# Derived by \`node ${GATE} --write\` from algorithms/${id} (i18n/*.md, algorithm.rhai, contract.json), ${ref.entryPath} and ${MANIFEST}: ${LABELS.en.editNote}.`,
    `schema: ${DOC_SCHEMA}`, `id: ${id}`, `locale: ${loc}`, `review: ${prov.review ?? 'draft'}`, `authored_by: ${JSON.stringify(prov.authored_by ?? '')}`, '---', '');
  s.push(`# ${t('title')}`, '');
  s.push(`**${L.language}:** ${L.self} · ${other.map((o) => `[${L.other[o]}](README.${o}.md)`).join(' · ')} · [${L.onSite}](${site(loc)})`, '');
  s.push(`> **${L.status[prov.review] ?? L.status.draft}.** ${cap(L.by(prov))}; ${prov.review === 'reviewed' ? L.reviewedBy(prov) : L.notReviewed}.`, '');
  s.push(t('summary'), '');
  s.push(`## ${L.motivation}`, '', t('motivation'), '');
  s.push(`## ${L.explanation}`, '', t('explanation'), '', `### ${L.steps}`, '', t('steps'), '');
  if (keys('precondition').length) s.push(`## ${L.assumptions}`, '', ...keys('precondition').map((k) => `- ${line(k)}`), '');
  s.push(`## ${L.input}`, '', `| ${L.th.param} | ${L.th.type} | ${L.th.default} | ${L.th.range} | ${L.th.meaning} |`, '|---|---|---|---|---|');
  for (const p of ref.params) s.push(`| \`${p.path}\` | ${typeOf(L, p.schema)} | \`${cell(shortValue(L, loc, p.default))}\` | ${rangeOf(L, loc, p)} | ${cell(t(`param.${p.path}`))} |`);
  s.push('', `## ${L.output}`, '', `| ${L.th.field} | ${L.th.type} |`, '|---|---|', ...ref.outputs.map((o) => `| \`${o.name}\` | ${typeOf(L, o.schema)} |`), '');
  s.push(`## ${L.complexity}`, '', `**${t('complexity')}**`, '', t('complexity-interpretation'), '');
  s.push(`## ${L.objectives}`, '', ...keys('objective').map((k) => `- ${line(k)}`), '');
  s.push(`## ${L.misconceptions}`, '', ...keys('misconception').map((k) => `- ${line(k)}`), '');
  if (keys('exercise').length) {
    s.push(`## ${L.exercises}`, '');
    for (const k of keys('exercise')) s.push(`- **${k.slice('exercise.'.length)}** · ${line(k)}`);
    s.push('');
  }
  s.push(`## ${L.experiment}`, '', t('experiment'), '');
  if (keys('property').length) s.push(`## ${L.oracle}`, '', ...keys('property').map((k) => `- \`${k.slice('property.'.length)}\`: ${line(k)}`), '');
  if (ref.contract) {
    s.push(`## ${L.formal}`, '', L.relation[ref.contract.relation] ?? ref.contract.relation, '');
    if (u.has('formal.scope')) s.push(t('formal.scope'), '');
  }
  s.push(`## ${L.teaching}`, '', t('teaching'), '', `## ${L.accessibility}`, '', t('accessibility'), '');
  s.push(`## ${L.run}`, '');
  const ex = ref.examples[0];
  if (ex) s.push(`${L.example}:`, '', '```json input', JSON.stringify(ex.input), '```', '');
  const req = ex ? JSON.stringify(ex.input) : '{}';
  s.push(`| ${L.th.where} | ${L.th.how} |`, '|---|---|',
    `| ${L.browser} | [${L.cell}](${SITE}#/book/cell/${ref.capability}) · [${L.plate}](${SITE}#/p/${id}) · [${L.ide}](${site(loc)}) |`,
    `| CLI | \`echo '${req}' \\| just capabilities invoke ${ref.capability} -\` |`,
    `| HTTP | \`POST /capabilities/${ref.capability}/invoke\` (\`just capabilities http\`) |`,
    `| MCP | \`${ref.tool}\` (\`algoglyph capabilities mcp\`) |`, '');
  s.push(`## ${L.evidence}`, '', `| ${L.th.what} | ${L.th.state} |`, '|---|---|');
  if (ref.contract) {
    s.push(`| ${L.ev.contract} | ${L.version} ${ref.contract.version}, \`${ref.contract.digest}\` |`);
    if (ref.contract.runtime) s.push(`| ${L.ev.runtime} | algoglyph-runtime ${ref.contract.runtime} |`);
    const ev = ref.contract.evidence ?? {};
    if (ev.lean) s.push(`| ${L.ev.lean} | \`${ev.lean.file}\`${ev.lean.sorry_free ? `: ${L.sorryFree}` : ''}; ${L.leanBy} \`scripts/lean.mjs\` |`);
    if (ev.tests?.length) s.push(`| ${L.ev.tests} | ${ev.tests.map((x) => `\`${x}\``).join(', ')} |`);
    if (ev.e2e) s.push(`| ${L.ev.e2e} | \`${ev.e2e}\` |`);
    if (ev.gate) s.push(`| ${L.ev.gate} | \`${ev.gate}\`, \`${GATE}\` |`);
  }
  if (ref.package.digest) s.push(`| ${L.ev.package} | \`${ref.package.digest}\` |`);
  s.push(`| ${L.ev.translation} | ${L.status[prov.review] ?? L.status.draft}: ${L.by(prov)} |`, '');
  return `${s.join('\n').replace(/\n{3,}/g, '\n\n').trimEnd()}\n`;
}

// ---------- the gate ----------

/**
 * The ledger: every package, by locale. Complete means opted in and judged whole; a package with
 * no i18n/ folder is a gap in both locales (its derived README is English reference, not the
 * bilingual surface) and is counted, never hidden. A fallback to English is a gap, not coverage.
 */
export function ledger(root, results = null) {
  const all = packages(root);
  const opted = optedIn(root);
  const judged = results ?? Object.fromEntries(opted.map((id) => [id, judge(root, id)]));
  const rows = all.map((id) => {
    const r = judged[id];
    const state = !r ? 'gap' : r.errors.length ? 'incomplete' : 'complete';
    return { id, opted: Boolean(r), cs: state, en: state, errors: r?.errors.length ?? 0 };
  });
  const count = (loc, s) => rows.filter((x) => x[loc] === s).length;
  return {
    packages: all.length, optedIn: opted.length,
    cs: { complete: count('cs', 'complete'), incomplete: count('cs', 'incomplete'), gap: count('cs', 'gap') },
    en: { complete: count('en', 'complete'), incomplete: count('en', 'incomplete'), gap: count('en', 'gap') },
    rows,
  };
}

/** Write the derived documents of every whole opted-in package; a package with a defect gets none. */
export function write(root) {
  const out = [];
  for (const id of optedIn(root)) {
    const r = judge(root, id);
    if (!r.model) { out.push(...r.errors); continue; }
    for (const loc of LOCALES) writeFileSync(join(root, `algorithms/${id}/i18n/README.${loc}.md`), render(r.model, loc));
  }
  return out;
}

/** The files a package's model reads, copied into another root (the self-test's sandbox). */
export function copyPackage(root, to, id) {
  for (const p of [`algorithms/${id}`, entryPathOf(root, id), MANIFEST]) {
    if (!p) continue;
    if (!has(root, p)) continue;
    mkdirSync(dirname(join(to, p)), { recursive: true });
    cpSync(join(root, p), join(to, p), { recursive: true });
  }
}

const edit = (root, p, fn) => writeFileSync(join(root, p), fn(read(root, p)));
const cutUnit = (text, key) => text.replace(new RegExp(`^## ${key.replace('.', '\\.')}\\n[\\s\\S]*?(?=^## |(?![\\s\\S]))`, 'm'), '');
const setProv = (text, lines) => text.replace(/^provenance:\n(?: {2}.*\n)+/m, `provenance:\n${lines.map((l) => `  ${l}`).join('\n')}\n`);

/**
 * Plant each defect class in a copy of one whole package and require the gate to name it. The
 * first result is the untouched copy, which must be clean; every other must be refused by its code.
 */
export function selfTest(root, id) {
  const cs = `algorithms/${id}/i18n/cs.md`;
  const en = `algorithms/${id}/i18n/en.md`;
  // the package's own first exercise, never a literal id: any opted-in package can be the one planted in
  const exercise = [...sources(root, id, []).units.keys()].find((k) => k.startsWith('exercise.')) ?? 'exercise.none';
  const plants = [
    ['clean copy', null, () => undefined],
    ['bad-frontmatter', 'bad-frontmatter', (r) => edit(r, cs, (t) => t.replace(/^locale: cs$/m, 'locale: de'))],
    ['malformed-body', 'malformed-body', (r) => edit(r, cs, (t) => t.replace(/^---\n\n/m, '---\n\nStray text that belongs to no unit.\n\n'))],
    ['missing-section', 'missing-section', (r) => edit(r, cs, (t) => cutUnit(t, 'motivation'))],
    ['missing-section (pivot prose)', 'missing-section', (r) => edit(r, en, (t) => cutUnit(t, 'accessibility'))],
    ['missing-key', 'missing-key', (r) => edit(r, cs, (t) => cutUnit(t, exercise))],
    // an underscored parameter path is a valid unit id: the plant adds one to the manifest and translates it
    ['underscored param key (accepted)', null, (r) => {
      const help = 'a planted parameter whose path has an underscore';
      edit(r, MANIFEST, (t) => {
        const m = JSON.parse(t);
        const cap = m.capabilities.find((c) => c.cell?.origin?.package === id), first = cap.cell.params[0];
        cap.cell.params.push({ ...first, path: 'planted_key', help });
        cap.input_schema.properties.planted_key = cap.input_schema.properties[first.path];
        return JSON.stringify(m, null, 2);
      });
      edit(r, cs, (t) => `${t.replace(/^translates:\n/m, `translates:\n  param.planted_key: "${fp(help)}"\n`).trimEnd()}\n\n## param.planted_key\n\nvložený parametr, jehož cesta má podtržítko\n`);
      write(r);
    }],
    ['malformed-body (an underscore in the first segment)', 'malformed-body', (r) => edit(r, cs, (t) => `${t.trimEnd()}\n\n## param_x.planted\n\nŠpatný klíč.\n`)],
    ['orphan-key', 'orphan-key', (r) => edit(r, cs, (t) => `${t.trimEnd()}\n\n## exercise.no-such-exercise\n\nCvičení, které neexistuje.\n`)],
    ['duplicate-key', 'duplicate-key', (r) => edit(r, cs, (t) => `${t.trimEnd()}\n\n## motivation\n\nPodruhé.\n`)],
    ['untranslated', 'untranslated', (r) => {
      const { units } = sources(r, id, []);
      edit(r, cs, (t) => t.replace(/^## summary\n[\s\S]*?(?=^## )/m, `## summary\n\n${units.get('summary').text}\n\n`));
    }],
    ['stale-fingerprint (the English summary changed)', 'stale-fingerprint', (r) => edit(r, `algorithms/${id}/algorithm.rhai`, (t) => t.replace(/^\/\/! # (.*)\n\/\/!\n\/\/! /m, (m) => `${m}Changed: `))],
    ['broken-link', 'broken-link', (r) => edit(r, cs, (t) => t.replace(/^## motivation\n\n/m, '## motivation\n\n[Odkaz](../no-such-file.md) ')) ],
    ['broken-link (site route)', 'broken-link', (r) => edit(r, cs, (t) => t.replace(/^## motivation\n\n/m, `## motivation\n\n[Tabule](${SITE}${['#', 'p', 'no-such-plate'].join('/')}) `))],
    ['broken-code-example (json)', 'broken-code-example', (r) => edit(r, cs, (t) => t.replace(/^## experiment\n\n/m, '## experiment\n\n```json\n{ "keys": [1, 2\n```\n\n'))],
    ['broken-code-example (request refused)', 'broken-code-example', (r) => edit(r, cs, (t) => t.replace(/^## experiment\n\n/m, '## experiment\n\n```json input\n{ "keys": [1, 2], "needle": 2 }\n```\n\n'))],
    ['broken-code-example (capability)', 'broken-code-example', (r) => edit(r, cs, (t) => t.replace(/^## experiment\n\n/m, '## experiment\n\nSpusťte `just capabilities invoke algoglyph.no-such-capability -`.\n\n'))],
    ['reviewed-without-reviewer', 'reviewed-without-reviewer', (r) => edit(r, cs, (t) => setProv(t, ['authored_by: agent (Claude Opus 5.5)', 'method: authored', 'review: reviewed']))],
    ['reviewed-without-reviewer (an agent)', 'reviewed-without-reviewer', (r) => edit(r, cs, (t) => setProv(t, ['authored_by: agent (Claude Opus 5.5)', 'method: authored', 'review: reviewed', 'reviewed_by: Claude', 'reviewed_at: 2026-12-10']))],
    ['reviewed-without-reviewer (machine translation)', 'reviewed-without-reviewer', (r) => edit(r, cs, (t) => setProv(t, ['authored_by: a translation service', 'method: machine-translated', 'review: reviewed']))],
    ['stale-review', 'stale-review', (r) => edit(r, cs, (t) => setProv(t, ['authored_by: agent (Claude Opus 5.5)', 'method: authored', 'review: reviewed', 'reviewed_by: Jana Nováková', 'reviewed_at: 2026-12-10', 'reviewed_digest: "sha256:0000000000000000"']))],
    ['stale-derived', 'stale-derived', (r) => edit(r, `algorithms/${id}/i18n/README.cs.md`, (t) => `${t}\nRučně dopsaný řádek.\n`)],
  ];
  const results = [];
  for (const [name, code, plant] of plants) {
    const tmp = mkdtempSync(join(tmpdir(), 'algoglyph-i18n-'));
    try {
      copyPackage(root, tmp, id);
      plant(tmp);
      const { errors } = judge(tmp, id);
      const refused = code === null ? errors.length === 0 : errors.some((e) => e.code === code);
      results.push({ name, code, refused, errors: errors.map(format) });
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  }
  return results;
}
