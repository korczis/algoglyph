// The Algorithm Contract compiler and validator (ADR 0031, rule project.algorithm-contract).
// One contract per algorithm, authored once in the catalogue entry's `contract` block (and the
// pedagogy beside it), checked against the package's files and compiled into an immutable,
// content-addressed algorithms/<id>/contract.json. Everything the contract names resolves in
// src/contract/registry.mjs or is refused. Pure over a repository root, so the negative controls
// run it on copies. scripts/contract.mjs is the command line.
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { ORACLES, preconditionFailures, RELATIONS } from '../../src/contract/registry.mjs';
import { capabilityOf } from './algo.mjs';
import { leanProved, splitFrontMatter } from './catalogue.mjs';
import { folderEntries, REGION_BEGIN } from './folders.mjs';
import { missingOf } from './refused-requests.mjs';
import { check, loadSchema } from './schema.mjs';

export const SCHEMA = 'algoglyph.contract/v1';
export const CASES_SCHEMA = 'algoglyph.cases/v1';
export const ENTRIES = 'catalogue/entries';
export const ALGORITHMS = 'algorithms';
export const RULE_FILE = '.ai/repo/rules/project/algorithm-contract.v1.md';
export const GATE = 'scripts/contract.mjs';
/** The tests and the browser audit that stand behind a contract; each must exist. */
export const EVIDENCE = { tests: ['test/contract.test.ts', 'test/contract-gate.test.ts'], e2e: 'scripts/lib/audit-contract.mjs' };
/** Where the gate is wired: the local gate, CI and the package scripts. */
export const WIRED = ['scripts/verify-all.sh', '.github/workflows/ci.yml', 'package.json'];

export const sha = (bytes) => `sha256:${createHash('sha256').update(bytes).digest('hex')}`;

/** JSON with every object's keys sorted: the same value always has the same bytes. */
export function canonical(v) {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object') {
    return `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`;
  }
  return JSON.stringify(v);
}

const read = (root, path) => readFileSync(join(root, path), 'utf8');
const has = (root, path) => existsSync(join(root, path));
const stripRhaiComments = (src) => src.replace(/\/\/[^\n]*/g, '');

/**
 * Every entry file and where it lives: the folder's README.md once the algorithm is in its folder
 * (ADR 0021, scripts/lib/folders.mjs), else catalogue/entries/<id>.md. One resolver, as the loader.
 */
export function entryFiles(root) {
  const out = new Map(folderEntries(root).map((e) => [e.id, e.rel]));
  const dir = join(root, ENTRIES);
  if (existsSync(dir)) for (const f of readdirSync(dir).filter((n) => n.endsWith('.md'))) {
    if (!out.has(f.slice(0, -3))) out.set(f.slice(0, -3), `${ENTRIES}/${f}`);
  }
  return out;
}

/** The path of an entry's own file, or null when it has none. */
export const entryPathOf = (root, id) => entryFiles(root).get(id) ?? null;

/** Entries whose front matter carries a `contract` block, found by path and a line scan. */
export function contractedIds(root) {
  return [...entryFiles(root)].filter(([, rel]) => {
    const split = splitFrontMatter(readFileSync(join(root, rel), 'utf8'));
    return split && /^contract:/m.test(split.head);
  }).map(([id]) => id).sort();
}

/** The capability the package computes, as public/capabilities.json records it (digests included). */
function capabilityOfPackage(root, id) {
  try {
    const caps = JSON.parse(read(root, 'public/capabilities.json')).capabilities ?? [];
    const cap = capabilityOf(id, caps);
    return cap ? { version: cap.contract_version ?? null, digest: cap.cell?.contract_digest ?? null, source: cap.cell?.origin?.digest ?? null } : null;
  } catch { return null; }
}

/** The algorithm folders that hold contract files, with or without an entry that declares them. */
export function foldersWithContractFiles(root) {
  const dir = join(root, ALGORITHMS);
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((d) => has(root, `${ALGORITHMS}/${d}/contract.json`) || has(root, `${ALGORITHMS}/${d}/cases.json`)).sort();
}

const crateVersion = (root) => {
  try { return /^version\s*=\s*"([^"]+)"/m.exec(read(root, 'crates/algoglyph-runtime/Cargo.toml'))?.[1] ?? null; } catch { return null; }
};

/**
 * The declarations of an entry: the contract block and the pedagogy a learner meets, as authored.
 * Their digest is what a version covers.
 */
export function declarations(fm) {
  const p = fm.pedagogy ?? {};
  return {
    contract: fm.contract,
    pedagogy: { objectives: p.objectives ?? [], misconceptions: p.misconceptions ?? [], exercises: p.exercises ?? [] },
    complexity: fm.complexity ?? null,
  };
}

/** A mutation applied to a source: each `find` must occur exactly once. */
export function applyMutations(source, mutations) {
  let out = source;
  for (const m of mutations) {
    const n = out.split(m.find).length - 1;
    if (n !== 1) throw new Error(`mutation ${JSON.stringify(m.find)} occurs ${n} times, not once`);
    out = out.replace(m.find, () => m.replace);
  }
  return out;
}

/**
 * Compile the contract of `id` from the repository at `root`. Returns `{ contract, errors }`;
 * `contract` is null when it cannot be compiled. `prior` is the committed contract.json (its
 * history makes a version immutable).
 */
export function compile(root, id, prior = null) {
  const errors = [];
  const err = (m) => errors.push(`${id}: ${m}`);
  const entryPath = entryPathOf(root, id);
  if (!entryPath) { err(`no catalogue entry (neither ${ALGORITHMS}/${id}/README.md nor ${ENTRIES}/${id}.md)`); return { contract: null, errors }; }
  const entryText = read(root, entryPath);
  const split = splitFrontMatter(entryText);
  let fm = null;
  try { fm = split ? parseYaml(split.head) : null; } catch (e) { err(`front matter is not YAML: ${e.message}`); }
  if (!fm?.contract) { err('the entry has no `contract` block'); return { contract: null, errors }; }

  // 1. the block against the schema: shapes, enums, and every registry id resolved
  const schema = loadSchema(join(root, 'catalogue/schema/entry.yaml'));
  const found = [];
  check(fm.contract, schema.fields.contract, 'contract', found, []);
  if (fm.pedagogy) check(fm.pedagogy, schema.fields.pedagogy, 'pedagogy', found, []);
  for (const m of found) err(m);
  if (found.length) return { contract: null, errors };
  const c = fm.contract;

  // 2. the package: run is the algorithm; example, meta and check frame it
  const dir = `${ALGORITHMS}/${id}`;
  const rhaiPath = `${dir}/algorithm.rhai`;
  if (!has(root, rhaiPath)) { err(`${rhaiPath} is missing`); return { contract: null, errors }; }
  const rhai = read(root, rhaiPath);
  const code = stripRhaiComments(rhai);
  for (const fn of ['run', 'example', 'meta', 'check']) {
    if (!new RegExp(`\\bfn\\s+${fn}\\s*\\(`).test(code)) err(`${rhaiPath} has no fn ${fn}()`);
  }
  if (!new RegExp(`\\b${c.trace.path}\\b`).test(code)) err(`${rhaiPath} never mentions the trace path "${c.trace.path}"`);

  // 3. the README is the entry (ADR 0021) plus the region `just algorithms readme` derives from the
  //    script; the capability manifest records the script's digest, so a stale one is refused here
  const readmePath = `${dir}/README.md`;
  const pkg = capabilityOfPackage(root, id);
  let readmeText = '';
  if (!has(root, readmePath)) err(`${readmePath} is missing; run just algorithms readme`);
  else {
    readmeText = read(root, readmePath);
    if (!readmeText.includes(REGION_BEGIN)) err(`${readmePath} has no derived region: it is never authored; run just algorithms readme`);
    if (entryPath !== readmePath) err(`${readmePath} is not the entry: the entry lives in ${entryPath}; run just algo migrate ${id}`);
  }
  if (!pkg) err(`public/capabilities.json has no capability for ${id}; run just algorithms readme`);
  else if (pkg.source !== sha(rhai)) err(`${readmePath} is stale: the capability records script digest ${pkg.source}, the script's is ${sha(rhai)}; run just algorithms readme`);

  // 4. the independent reference cases
  const casesPath = `${dir}/${c.cases}`;
  let casesText = '';
  if (!has(root, casesPath)) err(`${casesPath} is missing`);
  else {
    casesText = read(root, casesPath);
    let doc = null;
    try { doc = JSON.parse(casesText); } catch (e) { err(`${casesPath} is not JSON: ${e.message}`); }
    if (doc) {
      if (doc.schema !== CASES_SCHEMA) err(`${casesPath}: schema must be ${CASES_SCHEMA}`);
      if (doc.id !== id) err(`${casesPath}: id must be ${id}`);
      if (!Array.isArray(doc.cases) || doc.cases.length < 3) err(`${casesPath}: at least 3 cases`);
      const seen = new Set();
      for (const k of doc.cases ?? []) {
        if (seen.has(k.id)) err(`${casesPath}: duplicate case ${k.id}`);
        seen.add(k.id);
        for (const f of preconditionFailures(c.preconditions.map((p) => p.id), k.input)) err(`${casesPath}: case ${k.id} breaks ${f.validator}: ${f.message}`);
        const why = ORACLES[c.oracle].caseError(k);
        if (why) err(`${casesPath}: case ${k.id}: ${why}`);
      }
      // the requests the package must refuse: each by the precondition it names, none by the script
      if (doc.refused !== undefined && !Array.isArray(doc.refused)) err(`${casesPath}: refused must be a list`);
      const declared = c.preconditions.map((p) => p.id);
      for (const r of Array.isArray(doc.refused) ? doc.refused : []) {
        const gaps = missingOf(r);
        if (gaps.length) { err(`${casesPath}: refused ${r?.id ?? 'request'} has no ${gaps.join(', ')}`); continue; }
        if (seen.has(r.id)) err(`${casesPath}: duplicate case ${r.id}`);
        seen.add(r.id);
        if (!declared.includes(r.validator)) err(`${casesPath}: refused ${r.id} names ${r.validator}, which the contract does not declare`);
        else if (!preconditionFailures(declared, r.input).some((f) => f.validator === r.validator)) err(`${casesPath}: refused ${r.id}: ${r.validator} lets the request through`);
      }
    }
  }

  // 5. the formal file: labelled for what it proves, never a sorry, never a bridge that is not
  let lean = null;
  if (!RELATIONS.includes(c.formal.relation_to_rhai)) err(`formal.relation_to_rhai ${c.formal.relation_to_rhai} is not one of ${RELATIONS.join(', ')}`);
  if (c.formal.lean) {
    const leanPath = `${dir}/${c.formal.lean}`;
    if (!has(root, leanPath)) err(`${leanPath} is missing`);
    else {
      const text = read(root, leanPath);
      if (!leanProved(text)) err(`${leanPath} holds a sorry or admit: an open goal is not a backing`);
      if (c.formal.relation_to_rhai === 'bridged' && !/\btheorem\s+rhai_refines_model\b/.test(text)) {
        err(`${leanPath}: relation_to_rhai is bridged but no theorem rhai_refines_model proves the bridge`);
      }
      lean = { file: leanPath, digest: sha(text), sorry_free: leanProved(text), checked_by: 'scripts/lean.mjs, the pinned compiler, in CI' };
    }
  } else {
    if (c.formal.relation_to_rhai !== 'none') err('formal.relation_to_rhai must be none without a Lean file');
    // a proof the contract denies: the page would tell its reader that nothing is proved
    if (has(root, `${dir}/algorithm.lean`) && leanProved(read(root, `${dir}/algorithm.lean`))) err(`${dir}/algorithm.lean is proved and the contract cites no Lean file: name it in formal.lean`);
  }
  let caseTheoremsFresh = false;
  let caseCount = 0;
  if (c.formal.case_theorems) {
    const ct = c.formal.case_theorems;
    const cp = `${dir}/${ct.file}`;
    try {
      const cs = JSON.parse(casesText).cases ?? [];
      caseCount = cs.length;
      if (!has(root, cp)) err(`${cp} is missing; run npm run contract`);
      else if (read(root, cp) !== caseTheoremsSource(id, ct, cs)) err(`${cp} is stale (cases.json or the declared statement changed); run npm run contract`);
      else caseTheoremsFresh = true;
    } catch (e) { err(`case_theorems: ${e.message}`); }
  }

  // 5b. the browser walk: planted edit applies, named properties are the contract's
  if (!c.walk) err('the contract declares no walk (contract.walk: the edit the browser gate plants and the properties it expects)');
  else {
    try { applyMutations(rhai, [c.walk.edit]); } catch (e) { err(`contract.walk.edit: ${e.message}`); }
    for (const v of [c.walk.editViolates, ...c.walk.lieViolates]) if (!c.properties.includes(v)) err(`contract.walk: ${v} is not one of the contract's properties`);
  }

  // 6. exercises: every broken variant must apply to this script
  for (const ex of fm.pedagogy?.exercises ?? []) {
    try { applyMutations(rhai, ex.mutations ?? []); } catch (e) { err(`exercise ${ex.id}: ${e.message}`); }
    if ((ex.mutations ?? []).length && !(ex.violates ?? []).length) err(`exercise ${ex.id}: a broken variant must say which properties it violates`);
    for (const v of ex.violates ?? []) if (!c.properties.includes(v)) err(`exercise ${ex.id}: ${v} is not one of the contract's properties`);
  }

  // 7. evidence the contract points at exists
  for (const t of [...EVIDENCE.tests, EVIDENCE.e2e]) if (!has(root, t)) err(`evidence ${t} is missing`);
  if (errors.length) return { contract: null, errors };

  // 8. compile; the history makes a version immutable
  const decl = declarations(fm);
  const declDigest = sha(canonical(decl));
  const history = [...(prior?.history ?? [])];
  const last = history.at(-1);
  if (last && c.version < last.version) err(`contract version ${c.version} is below the recorded ${last.version}`);
  const recorded = history.find((h) => h.version === c.version);
  if (recorded && recorded.digest !== declDigest) {
    err(`the declarations changed without a version bump: version ${c.version} is recorded as ${recorded.digest}, they now digest to ${declDigest}; raise contract.version`);
  }
  if (!recorded) history.push({ version: c.version, digest: declDigest });
  if (errors.length) return { contract: null, errors };
  const contract = {
    schema: SCHEMA,
    id,
    version: c.version,
    declarations: decl,
    declarations_digest: declDigest,
    sources: { entry: sha(entryText), rhai: sha(rhai), cases: sha(casesText), readme: sha(readmeText), lean: lean?.digest ?? null },
    versions: {
      entry_schema: fm.schema ?? 'algoglyph.entry/v1',
      contract_schema: SCHEMA,
      runtime_crate: crateVersion(root),
      package_contract: { version: pkg?.version ?? null, digest: pkg?.digest ?? null },
    },
    registry: { validators: c.preconditions.map((p) => p.id), oracle: c.oracle, properties: c.properties, adapter: c.trace.adapter },
    evidence: { lean, tests: EVIDENCE.tests, e2e: EVIDENCE.e2e, gate: GATE },
    epistemics: {
      lean_level: leanLevel({ text: lean ? read(root, lean.file) : null, relation: c.formal.relation_to_rhai, caseTheoremsFresh, caseCount }),
      relation_to_rhai: c.formal.relation_to_rhai,
      statement: c.formal.relation_to_rhai === 'bridged'
        ? 'a proof bridges the Rhai to the Lean model'
        : 'Lean proves a model, not this Rhai; the Rhai is conformance-tested by the independent oracle and the reference cases',
    },
    history,
  };
  contract.digest = sha(canonical(contract));
  return { contract, errors };
}

/** What the committed contract.json is, or null. */
export function committed(root, id) {
  const p = `${ALGORITHMS}/${id}/contract.json`;
  if (!has(root, p)) return null;
  try { return JSON.parse(read(root, p)); } catch { return null; }
}

/** The files a text says it is ENFORCED by: ``ENFORCED by `path` ``. */
export const enforcementClaims = (text) => [...text.matchAll(/ENFORCED by `([^`]+)`/g)].map((m) => m[1]);

/** The rule's own claims: each file it is ENFORCED by exists and is wired into every gate. */
export function ruleErrors(root, ruleFile = RULE_FILE) {
  if (!has(root, ruleFile)) return [`${ruleFile} is missing`];
  const errors = [];
  const claims = enforcementClaims(read(root, ruleFile));
  if (!claims.length) errors.push(`${ruleFile} names no validator: a blocking rule says what it is ENFORCED by`);
  for (const f of claims) {
    if (!has(root, f)) { errors.push(`${ruleFile} claims ENFORCED by ${f}, which does not exist`); continue; }
    const missing = WIRED.filter((w) => !has(root, w) || !read(root, w).includes(f));
    if (missing.length) errors.push(`${ruleFile} claims ENFORCED by ${f}, but ${missing.join(', ')} never runs it`);
  }
  return errors;
}

/** Every refusal the gate makes for the repository at `root`; empty when the contracts hold. */
export function verify(root) {
  const errors = [];
  const ids = contractedIds(root);
  for (const folder of foldersWithContractFiles(root)) {
    if (!ids.includes(folder)) errors.push(`${folder}: ${ALGORITHMS}/${folder} holds contract files but its entry has no \`contract\` block (or no entry)`);
  }
  for (const id of ids) {
    const prior = committed(root, id);
    const { contract, errors: e } = compile(root, id, prior);
    errors.push(...e);
    if (!contract) continue;
    if (!prior) errors.push(`${id}: ${ALGORITHMS}/${id}/contract.json is missing; run npm run contract`);
    else if (canonical(prior) !== canonical(contract)) errors.push(`${id}: ${ALGORITHMS}/${id}/contract.json is stale (a source or declaration changed); run npm run contract`);
  }
  const stale = modulesError(root);
  if (stale) errors.push(stale);
  errors.push(...ruleErrors(root));
  return errors;
}

// ---- negative controls ---------------------------------------------------------------------

/** The files a copy needs to be judged: the contract's own inputs and the places it is wired. */
const COPY = ['catalogue/schema/entry.yaml', 'src/contract', RULE_FILE, GATE, ...WIRED, ...EVIDENCE.tests, EVIDENCE.e2e,
  'crates/algoglyph-runtime/Cargo.toml', 'public/capabilities.json'];

const esc = (x) => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** What a control needs to know about one package, read from its own entry: nothing is a literal. */
export function controlData(root, id) {
  const fm = parseYaml(splitFrontMatter(read(root, entryPathOf(root, id))).head);
  const c = fm.contract;
  const cases = has(root, `${ALGORITHMS}/${id}/${c.cases}`) ? JSON.parse(read(root, `${ALGORITHMS}/${id}/${c.cases}`)) : { cases: [] };
  return { adapter: c.trace.adapter, validator: c.preconditions[0].id, oracle: c.oracle, property: c.properties[0],
    lean: c.formal.lean ?? null, relation: c.formal.relation_to_rhai, firstCase: cases.cases[0] ?? null,
    firstRefusal: cases.refused?.[0] ?? null,
    hasObjectives: Array.isArray(fm.pedagogy?.objectives) };
}

/**
 * Each control: a name, a change to a copy of the repository driven by the package's own data `d`,
 * the refusal it must draw, and when it applies (a package without a Lean file has no Lean control).
 */
export const CONTROLS = [
  { name: 'run() is missing', refuses: () => /has no fn run\(\)/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/algorithm.rhai`, 'fn run(', 'fn runx(') },
  { name: 'the contract changed without a version bump', refuses: () => /changed without a version bump/, applies: (d) => d.hasObjectives,
    edit: (r, id) => subRe(r, entryPathOf(r, id), /\n {2}objectives:\n( *)- /, '\n  objectives:\n$1- A tampered declaration that the version did not follow.\n$1- ') },
  { name: 'an unknown adapter id', refuses: (d) => new RegExp(`unknown adapter id "${esc(d.adapter)}-nope"`),
    edit: (r, id, d) => subRe(r, entryPathOf(r, id), new RegExp(`adapter: ${esc(d.adapter)}\\b`), `adapter: ${d.adapter}-nope`) },
  { name: 'an unknown validator id', refuses: (d) => new RegExp(`unknown validator id "${esc(d.validator)}-nope"`),
    edit: (r, id, d) => subRe(r, entryPathOf(r, id), new RegExp(`id: ${esc(d.validator)}\\b`), `id: ${d.validator}-nope`) },
  { name: 'an unknown oracle id', refuses: (d) => new RegExp(`unknown oracle id "${esc(d.oracle)}-nope"`),
    edit: (r, id, d) => subRe(r, entryPathOf(r, id), new RegExp(`oracle: ${esc(d.oracle)}\\b`), `oracle: ${d.oracle}-nope`) },
  { name: 'an unknown property id', refuses: (d) => new RegExp(`unknown property id "${esc(d.property)}-nope"`),
    edit: (r, id, d) => subRe(r, entryPathOf(r, id), new RegExp(`(\\n {2}properties:\\n {2}- )${esc(d.property)}\\b`), `$1${d.property}-nope`) },
  { name: 'an unknown key in the contract block', refuses: () => /unknown (key|field)/i,
    edit: (r, id) => subRe(r, entryPathOf(r, id), /\ncontract:\n/, '\ncontract:\n  smuggled_key: true\n') },
  { name: 'a catalogue entry is missing', refuses: () => /holds contract files but/,
    edit: (r, id) => rmSync(join(r, entryPathOf(r, id))) },
  { name: 'a README is stale', refuses: () => /README\.md is stale/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/algorithm.rhai`, '\nfn meta()', '\n// edited after the README was derived\nfn meta()') },
  { name: 'a README that is authored, not derived', refuses: () => /has no derived region/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/README.md`, REGION_BEGIN, '<!-- written by hand -->') },
  { name: 'a Lean sorry', refuses: () => /holds a sorry or admit/, applies: (d) => Boolean(d.lean),
    edit: (r, id, d) => append(r, `${ALGORITHMS}/${id}/${d.lean}`, '\ntheorem planted : 1 = 2 := by sorry\n') },
  { name: 'a proved Lean file the contract does not cite', refuses: () => /is proved and the contract cites no Lean file/, applies: (d) => d.lean === 'algorithm.lean',
    edit: (r, id) => subRe(r, entryPathOf(r, id), /\n {4}lean: algorithm\.lean\n/, '\n') },
  { name: 'a bridge claimed with no bridge theorem', refuses: () => /no theorem rhai_refines_model/, applies: (d) => d.relation === 'model-only',
    edit: (r, id) => sub(r, entryPathOf(r, id), 'relation_to_rhai: model-only', 'relation_to_rhai: bridged') },
  { name: 'a reference case its own oracle contradicts', refuses: (d) => new RegExp(`case ${esc(d.firstCase?.id)}: `), applies: (d) => Boolean(d.firstCase),
    edit: (r, id, d) => {
      const file = join(r, ALGORITHMS, id, 'cases.json');
      const doc = JSON.parse(readFileSync(file, 'utf8'));
      doc.cases[0] = ORACLES[d.oracle].contradict(doc.cases[0]);
      writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
    } },
  { name: 'a refused request the preconditions admit', refuses: (d) => new RegExp(`refused ${esc(d.firstRefusal?.id)}: .* lets the request through`), applies: (d) => Boolean(d.firstRefusal && d.firstCase),
    edit: (r, id, d) => {
      const file = join(r, ALGORITHMS, id, 'cases.json');
      const doc = JSON.parse(readFileSync(file, 'utf8'));
      doc.refused[0].input = doc.cases[0].input;
      writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
    } },
  { name: 'a stale contract.json', refuses: () => /contract\.json is stale/,
    edit: (r, id) => {
      const file = join(r, ALGORITHMS, id, 'cases.json');
      const doc = JSON.parse(readFileSync(file, 'utf8'));
      doc.note = `Edited. ${doc.note ?? ''}`;
      writeFileSync(file, `${JSON.stringify(doc, null, 2)}\n`);
    } },
  { name: 'a registry module the generated list does not import', refuses: () => /modules\.generated\.mjs is stale/, global: true,
    edit: (r) => writeFileSync(join(r, 'src/contract/zz-planted.mjs'), 'export const VALIDATORS = {};\n') },
  { name: 'a rule that claims ENFORCED by a validator that does not exist', refuses: () => /ENFORCED by scripts\/nope\.mjs, which does not exist/, global: true,
    edit: (r) => append(r, RULE_FILE, '\nIt is also ENFORCED by `scripts/nope.mjs`.\n') },
  { name: 'a rule whose validator no gate runs', refuses: () => /never runs it/, global: true,
    edit: (r) => writeFileSync(join(r, 'scripts/verify-all.sh'), read(r, 'scripts/verify-all.sh').replaceAll(GATE, 'scripts/unrelated.mjs')) },
];

function subRe(root, path, re, to) {
  const file = join(root, path);
  const text = readFileSync(file, 'utf8');
  if (!re.test(text)) throw new Error(`negative control: ${path} does not match ${re}`);
  writeFileSync(file, text.replace(re, to));
}
function sub(root, path, from, to) {
  const file = join(root, path);
  const text = readFileSync(file, 'utf8');
  if (!text.includes(from)) throw new Error(`negative control: ${path} does not contain ${JSON.stringify(from)}`);
  writeFileSync(file, text.replace(from, () => to));
}
function append(root, path, text) { writeFileSync(join(root, path), readFileSync(join(root, path), 'utf8') + text); }

/** A copy of what `id`'s contract is judged on, in a fresh temporary directory. */
export function copyOf(root, id) {
  const tmp = mkdtempSync(join(tmpdir(), 'contract-'));
  const put = (rel) => { mkdirSync(dirname(join(tmp, rel)), { recursive: true }); cpSync(join(root, rel), join(tmp, rel), { recursive: true }); };
  for (const rel of [...COPY, ...(has(root, RULE_FILE) ? enforcementClaims(read(root, RULE_FILE)) : []), entryPathOf(root, id), `${ALGORITHMS}/${id}`]) if (rel && has(root, rel)) put(rel);
  return tmp;
}

/**
 * Run every control that applies to `id` on its own copy: `{ name, refused, errors }`, refused when
 * the gate drew the refusal the control names. The untouched copy must verify clean first. A
 * `global` control (the rule itself) is run once, by the caller, on the first package.
 */
export function negativeControls(root, id, { global = true } = {}) {
  const baseline = copyOf(root, id);
  const base = verify(baseline);
  rmSync(baseline, { recursive: true, force: true });
  const out = [{ name: `${id}: the untouched copy verifies clean`, refused: base.length === 0, errors: base }];
  const d = controlData(root, id);
  for (const c of CONTROLS) {
    if ((c.applies && !c.applies(d)) || (c.global && !global)) continue;
    const tmp = copyOf(root, id);
    let errors;
    try { c.edit(tmp, id, d); errors = verify(tmp); } catch (e) { errors = [`control failed to apply: ${e.message}`]; } finally { rmSync(tmp, { recursive: true, force: true }); }
    out.push({ name: `${id}: ${c.name}`, refused: errors.some((m) => c.refuses(d).test(m)), errors });
  }
  return out;
}

// ---- the discovered registry modules --------------------------------------------------------

export const MODULES_FILE = 'src/contract/modules.generated.mjs';
const NOT_MODULES = new Set(['registry.mjs', 'modules.generated.mjs']);

/** The per-algorithm registry modules: src/contract/<id>.mjs, found by path, in code-unit order. */
export function registryModules(root) {
  const dir = join(root, 'src/contract');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.mjs') && !f.endsWith('.d.mts') && !NOT_MODULES.has(f) && !f.startsWith('_')).sort();
}

/**
 * The binding a module file is imported as: its name, never its position, so adding a package
 * changes only its own two lines and two package pull requests merge without a conflict (ADR 0035).
 */
export const moduleBinding = (f) => `m_${f.replace(/\.mjs$/, '').replace(/[^A-Za-z0-9]/g, '_')}`;

/** The text of src/contract/modules.generated.mjs for `root`: derived, never edited. */
export function modulesSource(root) {
  const files = registryModules(root);
  const names = files.map((f) => ({ f, n: moduleBinding(f) }));
  const clash = names.find(({ n }, i) => names.findIndex((x) => x.n === n) !== i);
  if (clash) throw new Error(`src/contract/${clash.f}: its binding ${clash.n} is another module's; rename one of them`);
  return [
    '// Derived by scripts/contract.mjs (npm run contract): every src/contract/<id>.mjs, in code-unit order.',
    '// Never edited; a stale copy is refused (rule project.algorithm-contract).',
    ...names.map(({ f, n }) => `import * as ${n} from './${f}';`),
    '',
    'export const MODULES = {',
    ...names.map(({ f, n }) => `  '${f}': ${n},`),
    '};',
    '',
  ].join('\n');
}

/** null when the committed modules file matches the files beside it, else why not. */
export function modulesError(root) {
  if (!has(root, MODULES_FILE)) return `${MODULES_FILE} is missing; run npm run contract`;
  return read(root, MODULES_FILE) === modulesSource(root) ? null : `${MODULES_FILE} is stale (a src/contract/<id>.mjs was added or removed); run npm run contract`;
}

/**
 * The browser walk of a package, from its own contract (never from literals): `walk` as declared,
 * and the first exercise that rewrites check() as the lying variant.
 */
export function walkPlan(root, id) {
  const fm = parseYaml(splitFrontMatter(read(root, entryPathOf(root, id))).head);
  const walk = fm.contract?.walk ?? null;
  const touchesCheck = (e) => (e.mutations ?? []).some((m) => /\bfn check\(/.test(m.find) || /\bfn check\(/.test(m.replace));
  const lie = (fm.pedagogy?.exercises ?? []).find(touchesCheck) ?? null;
  return { walk, lie };
}

// ---- Lean maturity (ADR 0032) ---------------------------------------------------------------

export const LEAN_LEVELS = ['none', 'definition', 'compiled-properties', 'output-correspondence', 'implementation-correspondence'];
const leanName = (id) => id.replace(/-/g, '_');
/** A case value as a Lean term: an array is a list literal, item by item; a string is quoted; a number or boolean is its own text. */
export const leanTerm = (v) => {
  if (Array.isArray(v)) return `[${v.map(leanTerm).join(', ')}]`;
  if (typeof v === 'string') return JSON.stringify(v);
  if (v === null || typeof v === 'object') throw new Error(`no Lean term for ${JSON.stringify(v)}: name the record's fields, as in {edges[from,to]}`);
  return String(v);
};
/**
 * A template filled from a case: `{a.b}` a value, `{edges[from,to]}` a list of records as tuples of
 * the named fields, `{cost?}` a value the case may leave out, as `some` or `none`. Any other field a
 * case does not state is refused, never written as text. A text may stand in its own quotes, `"{text}"`.
 */
export const fill = (tpl, c) => tpl.replace(/"(\{[\w.]+\})"/g, '$1').replace(/\{([\w.]+)(?:\[([\w,]+)\])?(\?)?\}/g, (_, path, fields, optional) => {
  const at = (o) => path.split('.').reduce((v, k) => v?.[k], o);
  const v = at(c.input) ?? at(c.expect);
  if (v === undefined || v === null) {
    if (optional) return 'none';
    throw new Error(`case ${c.id} states no ${path}`);
  }
  const tuple = (r) => `(${fields.split(',').map((k) => {
    if (r[k] === undefined || r[k] === null) throw new Error(`case ${c.id} states no ${path}.${k}`);
    return leanTerm(r[k]);
  }).join(', ')})`;
  const term = fields ? `[${v.map(tuple).join(', ')}]` : leanTerm(v);
  return optional ? `(some ${term})` : term;
});

/** The theorem a case's proof goes through before it is computed, or null: `by unfold Answers; decide +kernel` goes through none. */
export const caseLemma = (proof) => proof.replace(/\{[^}]*\}|\bunfold [^;]*;/g, '').match(/\b(?!(?:by|apply|exact|rw|decide|kernel)\b)[A-Za-z_][\w']*/)?.[0] ?? null;

/** What proves the cases, as the proof template says: the kernel computes each of them, with or without a theorem of the model first. */
export function casesProvedBy(proof) {
  const lemma = caseLemma(proof);
  if (!/\bdecide\b/.test(proof)) return [`Each reference case is stated to Lean and proved by \`${proof}\`.`];
  if (!lemma) return ['Each reference case is stated to Lean and decided by computation, which the kernel checks for', 'that one input.'];
  return [`Each reference case is stated to Lean. \`${lemma}\` of algorithm.lean reduces it to a condition that is`, 'decided by computation, which the kernel checks for that one input.'];
}

/** The text of the derived case-theorem file: one theorem per reference case, stated to Lean. */
export function caseTheoremsSource(id, ct, cases) {
  const names = cases.map((c) => `case_${leanName(c.id)}`);
  return [
    `import algorithms.«${id}».algorithm`,
    '',
    '/-!',
    `# ${ct.title}`,
    '',
    `Derived by scripts/contract.mjs (npm run contract) from algorithms/${id}/cases.json: never edited.`,
    ...casesProvedBy(ct.proof),
    '',
    'Proved (by `lake build`, with no `sorry`):',
    ...cases.map((c, i) => `- \`${names[i]}\`: ${fill(ct.statement, c)}`),
    '',
    'Not proved:',
    '- That `algorithm.rhai` returns these values. The package tests compare the Rhai with the same',
    '  cases.json; Lean states only that the model returns them. This is output correspondence on',
    '  these cases, not a proof about the Rhai.',
    '-/',
    '',
    `namespace ${ct.namespace}`,
    '',
    ...cases.flatMap((c, i) => [`theorem ${names[i]} : ${fill(ct.statement, c)} := ${fill(ct.proof, c)}`, '']),
    `end ${ct.namespace}`,
    '',
  ].join('\n');
}

/**
 * The Lean maturity a package earns, from what the files show: 1 none, 2 definition, 3 compiled
 * properties (theorems, no sorry; the Lean gate compiles them in CI), 4 output correspondence on
 * the stated reference cases, 5 implementation correspondence (a bridge theorem). Never a boolean.
 */
export function leanLevel({ text, relation, caseTheoremsFresh, caseCount }) {
  const base = { evidence: 'file structure; compilation is the Lean gate (scripts/lean.mjs, the Lean 4 proofs job)' };
  if (text == null) return { level: 1, name: LEAN_LEVELS[0], ...base };
  const proved = leanProved(text);
  const hasTheorem = /^\s*(theorem|lemma)\s/m.test(text);
  if (!proved || !hasTheorem) return { level: 2, name: LEAN_LEVELS[1], ...base };
  if (relation === 'bridged') return { level: 5, name: LEAN_LEVELS[4], ...base };
  if (caseTheoremsFresh && caseCount > 0) return { level: 4, name: LEAN_LEVELS[3], domain: `the ${caseCount} reference cases of cases.json`, ...base };
  return { level: 3, name: LEAN_LEVELS[2], ...base };
}

/** Write the derived case-theorem file of `id` when its contract declares one; returns its path or null. */
export function writeCaseTheorems(root, id) {
  const fm = parseYaml(splitFrontMatter(read(root, entryPathOf(root, id))).head);
  const ct = fm.contract?.formal?.case_theorems;
  if (!ct || !has(root, `${ALGORITHMS}/${id}/${fm.contract.cases}`)) return null;
  const cases = JSON.parse(read(root, `${ALGORITHMS}/${id}/${fm.contract.cases}`)).cases ?? [];
  const path = `${ALGORITHMS}/${id}/${ct.file}`;
  writeFileSync(join(root, path), caseTheoremsSource(id, ct, cases));
  return path;
}
