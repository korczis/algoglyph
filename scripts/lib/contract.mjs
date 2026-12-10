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
import { leanProved, splitFrontMatter } from './catalogue.mjs';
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

/** Entries whose front matter carries a `contract` block, found by path and a line scan. */
export function contractedIds(root) {
  const dir = join(root, ENTRIES);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.md')).filter((f) => {
    const split = splitFrontMatter(readFileSync(join(dir, f), 'utf8'));
    return split && /^contract:/m.test(split.head);
  }).map((f) => f.slice(0, -3)).sort();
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
  const entryPath = `${ENTRIES}/${id}.md`;
  if (!has(root, entryPath)) { err(`no catalogue entry ${entryPath}`); return { contract: null, errors }; }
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

  // 3. the README is derived: its digest is the script's, and its header says who writes it
  const readmePath = `${dir}/README.md`;
  let readme = null;
  let readmeText = '';
  if (!has(root, readmePath)) err(`${readmePath} is missing; run just algorithms readme`);
  else {
    readmeText = read(root, readmePath);
    const rs = splitFrontMatter(readmeText);
    try { readme = rs ? parseYaml(rs.head) : null; } catch { readme = null; }
    if (!readme || !/^# Derived by/m.test(rs?.head ?? '')) err(`${readmePath} is not derived (no "# Derived by" header): it is never authored`);
    else if (readme.digest !== sha(rhai)) err(`${readmePath} is stale: its digest is ${readme.digest}, the script's is ${sha(rhai)}; run just algorithms readme`);
    if (readme && readme.entry !== id) err(`${readmePath} names entry ${readme.entry}`);
  }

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
  } else if (c.formal.relation_to_rhai !== 'none') err('formal.relation_to_rhai must be none without a Lean file');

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
      package_contract: { version: readme.contract_version ?? null, digest: readme.contract_digest ?? null },
    },
    registry: { validators: c.preconditions.map((p) => p.id), oracle: c.oracle, properties: c.properties, adapter: c.trace.adapter },
    evidence: { lean, tests: EVIDENCE.tests, e2e: EVIDENCE.e2e, gate: GATE },
    epistemics: {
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
    if (!ids.includes(folder)) errors.push(`${folder}: ${ALGORITHMS}/${folder} holds contract files but ${ENTRIES}/${folder}.md has no \`contract\` block (or no entry)`);
  }
  for (const id of ids) {
    const prior = committed(root, id);
    const { contract, errors: e } = compile(root, id, prior);
    errors.push(...e);
    if (!contract) continue;
    if (!prior) errors.push(`${id}: ${ALGORITHMS}/${id}/contract.json is missing; run npm run contract`);
    else if (canonical(prior) !== canonical(contract)) errors.push(`${id}: ${ALGORITHMS}/${id}/contract.json is stale (a source or declaration changed); run npm run contract`);
  }
  errors.push(...ruleErrors(root));
  return errors;
}

// ---- negative controls ---------------------------------------------------------------------

/** The files a copy needs to be judged: the contract's own inputs and the places it is wired. */
const COPY = ['catalogue/schema/entry.yaml', RULE_FILE, GATE, ...WIRED, ...EVIDENCE.tests, EVIDENCE.e2e,
  'crates/algoglyph-runtime/Cargo.toml'];

/** Each control: a name, a change to a copy of the repository, and the refusal it must draw. */
export const CONTROLS = [
  { name: 'run() is missing', refuses: /has no fn run\(\)/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/algorithm.rhai`, 'fn run(', 'fn runx(') },
  { name: 'the contract changed without a version bump', refuses: /changed without a version bump/,
    edit: (r, id) => sub(r, `${ENTRIES}/${id}.md`, '  misconceptions:\n', '  misconceptions:\n  - A tampered declaration that the version did not follow.\n') },
  { name: 'an unknown adapter id', refuses: /unknown adapter id "probe-nope"/,
    edit: (r, id) => sub(r, `${ENTRIES}/${id}.md`, 'adapter: probe-interval', 'adapter: probe-nope') },
  { name: 'an unknown validator id', refuses: /unknown validator id "sorted-nope"/,
    edit: (r, id) => sub(r, `${ENTRIES}/${id}.md`, '{ id: sorted-ascending,', '{ id: sorted-nope,') },
  { name: 'an unknown oracle id', refuses: /unknown oracle id "oracle-nope"/,
    edit: (r, id) => sub(r, `${ENTRIES}/${id}.md`, 'oracle: binary-search-reference', 'oracle: oracle-nope') },
  { name: 'an unknown property id', refuses: /unknown property id "property-nope"/,
    edit: (r, id) => sub(r, `${ENTRIES}/${id}.md`, '  - miss-is-real\n  - agrees', '  - property-nope\n  - agrees') },
  { name: 'a catalogue entry is missing', refuses: /holds contract files but/,
    edit: (r, id) => rmSync(join(r, ENTRIES, `${id}.md`)) },
  { name: 'a README is stale', refuses: /README\.md is stale/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/algorithm.rhai`, '\nfn meta()', '\n// edited after the README was derived\nfn meta()') },
  { name: 'a README that is authored, not derived', refuses: /is not derived/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/README.md`, '# Derived by', '# Written by hand, not derived by') },
  { name: 'a Lean sorry', refuses: /holds a sorry or admit/,
    edit: (r, id) => append(r, `${ALGORITHMS}/${id}/algorithm.lean`, '\ntheorem planted : 1 = 2 := by sorry\n') },
  { name: 'a bridge claimed with no bridge theorem', refuses: /no theorem rhai_refines_model/,
    edit: (r, id) => sub(r, `${ENTRIES}/${id}.md`, 'relation_to_rhai: model-only', 'relation_to_rhai: bridged') },
  { name: 'a reference case a linear scan contradicts', refuses: /case hit-at-the-first-middle: expects found/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/cases.json`, '"found": true,\n        "index": 7', '"found": false,\n        "index": 7') },
  { name: 'a stale contract.json', refuses: /contract\.json is stale/,
    edit: (r, id) => sub(r, `${ALGORITHMS}/${id}/cases.json`, '"note": "', '"note": "Edited. ') },
  { name: 'a rule that claims ENFORCED by a validator that does not exist', refuses: /ENFORCED by scripts\/nope\.mjs, which does not exist/,
    edit: (r) => append(r, RULE_FILE, '\nIt is also ENFORCED by `scripts/nope.mjs`.\n') },
  { name: 'a rule whose validator no gate runs', refuses: /never runs it/,
    edit: (r) => writeFileSync(join(r, 'scripts/verify-all.sh'), read(r, 'scripts/verify-all.sh').replaceAll(GATE, 'scripts/unrelated.mjs')) },
];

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
  for (const rel of [...COPY, `${ENTRIES}/${id}.md`, `${ALGORITHMS}/${id}`]) if (has(root, rel)) put(rel);
  return tmp;
}

/**
 * Run every control on its own copy: `{ name, refused, errors }`, refused when the gate drew the
 * refusal the control names. The untouched copy must verify clean first.
 */
export function negativeControls(root, id) {
  const baseline = copyOf(root, id);
  const base = verify(baseline);
  rmSync(baseline, { recursive: true, force: true });
  const out = [{ name: 'the untouched copy verifies clean', refused: base.length === 0, errors: base }];
  for (const c of CONTROLS) {
    const tmp = copyOf(root, id);
    let errors;
    try { c.edit(tmp, id); errors = verify(tmp); } catch (e) { errors = [`control failed to apply: ${e.message}`]; } finally { rmSync(tmp, { recursive: true, force: true }); }
    out.push({ name: c.name, refused: errors.some((m) => c.refuses.test(m)), errors });
  }
  return out;
}
