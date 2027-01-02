// The papers (ADR 0041, rule project.pages-are-papers): one page per contracted algorithm package,
// composed as an academic paper from what the repository already holds. Nothing in a paper is typed
// here: the abstract, the introduction and the method are the package's authored text
// (algorithms/<id>/i18n/en.md and algorithm.rhai), the theorems are read out of its Lean files, the
// evaluation is its reference cases and its oracle, the limitations are the Lean header's own "Not
// proved" list, and the references are the catalogue's. A section with nothing in it is a finding,
// never an empty heading. Pure but for reading files: scripts/papers.mjs is the gate and
// scripts/lib/vite-papers.mjs writes the pages.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { optedIn, parseLocale, PIVOT, sources } from './i18n.mjs';
import { code, describe, readOpenGoals, shortName, theorems } from './lean.mjs';

export const PAPERS_DIR = 'papers';
export const CONFIG = 'config/papers.yaml';
/** The sections every paper has, in order. `key` names the model's part that must not be empty. */
export const SECTIONS = Object.freeze([
  { id: 'abstract', title: 'Abstract' },
  { id: 'introduction', title: 'Introduction' },
  { id: 'definitions', title: 'Problem and definitions' },
  { id: 'method', title: 'Algorithm' },
  { id: 'complexity', title: 'Complexity' },
  { id: 'theorems', title: 'Theorems and proofs' },
  { id: 'evaluation', title: 'Evaluation' },
  { id: 'limitations', title: 'Limitations' },
  { id: 'reproducibility', title: 'Reproducibility' },
  { id: 'references', title: 'References' },
]);

const read = (root, path) => readFileSync(join(root, path), 'utf8');

/**
 * The statement of theorem `name` in Lean source `text`: from its keyword to the `:=` or the first
 * `|` alternative that begins its proof, at bracket depth 0, so a default value inside a binder does
 * not end it. Null when the file does not declare it.
 */
export function statement(text, name) {
  const at = new RegExp(`^[ \\t]*(?:private\\s+|protected\\s+)?(?:theorem|lemma)\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?=[\\s(:{\\[])`, 'm').exec(code(text));
  if (!at) return null;
  let depth = 0;
  for (let i = at.index; i < text.length; i++) {
    const c = text[i];
    if ('([{⟨'.includes(c)) depth++;
    else if (')]}⟩'.includes(c)) depth--;
    else if (depth === 0 && (text.startsWith(':=', i) || /^\n\s*\|/.test(text.slice(i, i + 40)))) return text.slice(at.index, i).trim();
  }
  return null;
}

/** The line a theorem starts on, for its link into the repository. */
const lineOf = (text, name) => code(text).split('\n').findIndex((l) => new RegExp(`\\b(?:theorem|lemma)\\s+${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w'.])`).test(l)) + 1;

/** One package's theorems: each with its statement and the sentence of the header that cites it. */
export function proofsOf(root, id) {
  const file = `algorithms/${id}/algorithm.lean`;
  if (!existsSync(join(root, file))) return null;
  const text = read(root, file);
  const about = describe(file, text);
  const open = new Set(readOpenGoals(root).goals.filter((g) => g.file === file).map((g) => shortName(g.theorem)));
  const says = (n) => (about.proved ?? []).find((p) => p.includes(`\`${n}\``)) ?? null;
  const all = theorems(text).map((name) => ({ name, statement: statement(text, name), line: lineOf(text, name), says: says(name), open: open.has(name) }));
  const cases = `algorithms/${id}/cases.lean`;
  return {
    file, title: about.title, notProved: about.notProved ?? [],
    // the header's own list decides what is a result and what is a step on the way to one
    main: all.filter((t) => t.says || t.open), lemmas: all.filter((t) => !t.says && !t.open),
    caseFile: existsSync(join(root, cases)) ? cases : null,
    cases: existsSync(join(root, cases)) ? theorems(read(root, cases)).length : 0,
  };
}

/** The paper of package `id` in a language: every section's material, null or empty where the repository has none. */
export function paper(root, id, model, locale = PIVOT) {
  const { units, ref } = sources(root, id);
  const { units: authored, fm } = parseLocale(read(root, `algorithms/${id}/i18n/${PIVOT}.md`), id, []);
  const said = locale === PIVOT ? null : parseLocale(read(root, `algorithms/${id}/i18n/${locale}.md`), id, []).units;
  const t = (k) => said?.get(k) ?? authored.get(k) ?? units.get(k)?.text ?? '';
  const keys = (prefix) => [...units.keys()].filter((k) => k.startsWith(`${prefix}.`));
  const entry = model.entries.find((e) => e.id === id);
  const works = new Map(model.sources.map((s) => [s.id, s]));
  const contractFile = `algorithms/${id}/contract.json`;
  const contract = existsSync(join(root, contractFile)) ? JSON.parse(read(root, contractFile)) : null;
  const casesFile = `algorithms/${id}/cases.json`;
  const cases = existsSync(join(root, casesFile)) ? JSON.parse(read(root, casesFile)) : null;
  return {
    id, title: entry?.title ?? t('title'), engine: entry?.engine ?? null, path: entry?.path ?? [], tags: entry?.tags ?? [],
    authoredBy: fm?.provenance?.authored_by ?? null, review: fm?.provenance?.review ?? null,
    abstract: t('summary'),
    introduction: t('motivation'),
    definitions: {
      inputs: ref.params.map((p) => ({ name: p.path, type: typeName(p.schema), meaning: t(`param.${p.path}`) })),
      outputs: ref.outputs.map((o) => ({ name: o.name, type: typeName(o.schema) })),
      assumptions: keys('precondition').map(t),
    },
    method: { explanation: t('explanation'), steps: t('steps') },
    complexity: { bound: t('complexity'), reading: t('complexity-interpretation') },
    listing: read(root, `algorithms/${id}/algorithm.rhai`), hooks: hooksOf(root, id),
    proofs: proofsOf(root, id),
    evaluation: {
      cases: (cases?.cases ?? []).map((c) => ({ id: c.id, why: c.why ?? '' })), refused: (cases?.refused ?? []).length,
      properties: keys('property').map((k) => ({ id: k.slice('property.'.length), says: t(k) })), experiment: t('experiment'),
    },
    misconceptions: keys('misconception').map(t),
    contract: contract ? { version: contract.version, digest: contract.digest, level: contract.epistemics.lean_level ?? null, statement: contract.epistemics.statement, tests: contract.evidence.tests ?? [] } : null,
    capability: ref.capability,
    references: (entry?.sources ?? []).map((s) => ({ ...works.get(s.id), where: s.ref ?? '' })),
    related: (entry?.related ?? []).filter((r) => model.entries.some((e) => e.id === r)),
  };
}

/** The hook files a reader can run on package `id`: its own, then the general ones; found, not listed. */
export const hooksOf = (root, id) => [`algorithms/${id}/hooks`, 'hooks'].filter((d) => existsSync(join(root, d)))
  .flatMap((d) => readdirSync(join(root, d)).filter((f) => f.endsWith('.rhai')).sort().map((f) => ({ name: f.slice(0, -5), file: `${d}/${f}`, source: read(root, `${d}/${f}`) })));

function typeName(s = {}) {
  if (s.enum) return s.enum.map((v) => JSON.stringify(v)).join(' | ');
  if (s.type === 'array') return `array of ${typeName(s.items)}`;
  return [s.type ?? 'any'].flat().join(' | ');
}

/** What a paper lacks, as `{ section, message }`; an empty list is a paper. */
export function judge(p) {
  const out = [];
  const need = (section, ok, message) => { if (!ok) out.push({ section, message }); };
  need('abstract', p.abstract, 'no abstract: algorithm.rhai has no summary paragraph');
  need('introduction', p.introduction, 'no introduction: i18n/en.md has no motivation');
  need('definitions', p.definitions.inputs.length && p.definitions.outputs.length, 'the input or the output is not defined');
  need('definitions', p.definitions.assumptions.length, 'no assumption is stated: the contract has no precondition');
  need('method', p.method.explanation && p.method.steps, 'the method is not explained, or has no steps');
  need('complexity', p.complexity.bound && p.complexity.reading, 'no bound, or no reading of it');
  need('theorems', p.proofs?.main.some((t) => !t.open), 'no theorem is proved about it in Lean');
  for (const t of p.proofs?.main ?? []) need('theorems', t.statement, `the statement of ${t.name} cannot be read out of ${p.proofs.file}`);
  need('theorems', p.proofs?.cases, 'no reference case is proved in Lean (contract.formal.case_theorems)');
  need('evaluation', p.evaluation.cases.length, 'no reference case');
  need('evaluation', p.evaluation.properties.length, 'no property is judged by an independent oracle');
  need('evaluation', p.evaluation.experiment, 'no experiment');
  need('limitations', p.proofs?.notProved.length, 'nothing says what is not proved');
  need('reproducibility', p.contract, 'no compiled contract to reproduce');
  need('references', p.references.length, 'no reference');
  for (const r of p.references) need('references', r.title && (r.where || r.kind !== 'book'), `the reference ${r.id ?? '(unknown)'} names no work, or is a book with no place in it`);
  return out;
}

/** Every paper of the repository, by id. */
export const papers = (root, model, locale = PIVOT) => optedIn(root).map((id) => paper(root, id, model, locale));

/** config/papers.yaml: the sections a paper may still lack, by package. It only shrinks. */
export function readBaseline(root) {
  const file = join(root, CONFIG);
  return existsSync(file) ? parse(readFileSync(file, 'utf8'))?.missing ?? {} : {};
}

/**
 * The gate's findings: a paper that lacks a section the baseline does not name, a baseline entry
 * for a section the paper now has, and one for a package that has no paper.
 */
export function findings(all, baseline) {
  const out = [];
  for (const p of all) {
    const allowed = new Set(baseline[p.id] ?? []);
    const bad = judge(p);
    for (const b of bad) if (!allowed.has(b.section)) out.push(`${p.id}: ${b.section}: ${b.message}`);
    for (const s of allowed) if (!bad.some((b) => b.section === s)) out.push(`${p.id}: ${s} is listed as missing in ${CONFIG} and is there: delete it from the list`);
  }
  for (const id of Object.keys(baseline)) if (!all.some((p) => p.id === id)) out.push(`${id}: listed in ${CONFIG}, and there is no such paper`);
  return out;
}

/** What `--write-baseline` records: only sections already listed, so the list cannot grow. */
export const shrink = (all, baseline) => Object.fromEntries(all.map((p) => {
  const bad = new Set(judge(p).map((b) => b.section));
  return [p.id, (baseline[p.id] ?? []).filter((s) => bad.has(s))];
}).filter(([, v]) => v.length));
