// Whether an algorithm is complete (rule project.algorithm-complete, ADR 0042): what it owes, read
// from the repository, never typed. `config/algorithm-completeness.yaml` lists what the algorithms
// that predate the rule still owe; it only shrinks, so a new algorithm is complete or refused.
//
//   tests      tests/*.test.ts in its folder
//   rhai       the package algorithm.rhai
//   lines      every statement line of it run by its own requests (crates/algoglyph-rhai-coverage)
//   judged     `check` refuses at least one lie about every field of the result
//   lean       algorithm.lean states and proves a theorem, with no open goal
//   contract   the compiled contract.json
//   docs       i18n/ in both languages, judged whole by scripts/lib/i18n.mjs
//   bench      benches/*.bench.ts in its folder
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';
import { judge as judgeDocs } from './i18n.mjs';
import { leanStructure } from './inventory.mjs';

export const OWED = 'config/algorithm-completeness.yaml';
export const PARTS = ['tests', 'rhai', 'lines', 'judged', 'lean', 'contract', 'docs', 'bench'];
const OPEN_GOALS = 'config/lean-open-goals.yaml';
const SHORTEST_WHY = 30;

/** Run the coverage tool; its report by package id. */
export function measureLines(root) {
  const r = spawnSync('cargo', ['run', '--release', '--quiet', '--locked', '-p', 'algoglyph-rhai-coverage', '--', '--json'],
    { cwd: root, encoding: 'utf8', maxBuffer: 1 << 28, env: { ...process.env, ALGO_ROOT: root } });
  if (!r.stdout?.startsWith('{')) throw new Error(`algoglyph-rhai-coverage did not report: ${(r.stderr || r.error?.message || '').slice(0, 2000)}`);
  return JSON.parse(r.stdout);
}

const holds = (dir, suffix) => existsSync(dir) && readdirSync(dir).some((f) => f.endsWith(suffix));

/** What one algorithm owes: the parts by name, each with a sentence that says what is missing. */
export function owes(root, id, coverage, openGoals = readOpenGoals(root)) {
  const dir = join(root, 'algorithms', id);
  const out = {};
  if (!holds(join(dir, 'tests'), '.test.ts')) out.tests = 'no tests/*.test.ts in its folder';
  if (!holds(join(dir, 'benches'), '.bench.ts')) out.bench = 'no benches/*.bench.ts in its folder';
  if (!existsSync(join(dir, 'algorithm.rhai'))) {
    out.rhai = 'no algorithm.rhai';
    out.lines = 'no algorithm.rhai whose lines could run';
    out.judged = 'no algorithm.rhai whose check could judge';
  } else {
    const c = coverage[id];
    if (!c || c.error) {
      out.lines = `not measured: ${c?.error ?? 'the coverage tool does not report it'}`;
      out.judged = out.lines;
    } else {
      if (c.missed.length) out.lines = `algorithm.rhai line(s) ${c.missed.join(', ')} are run by no request (add one to tests/requests.json)`;
      if (!c.has_check) out.judged = 'no fn check(input, output)';
      else if (c.unjudged.length) out.judged = `check accepts every lie about ${c.unjudged.join(', ')}`;
    }
  }
  const lean = join(dir, 'algorithm.lean');
  if (!existsSync(lean)) out.lean = 'no algorithm.lean';
  else {
    const s = leanStructure(readFileSync(lean, 'utf8'));
    if (s.shortcuts || openGoals.has(id)) out.lean = 'algorithm.lean has an open goal';
    else if (!s.theorems) out.lean = 'algorithm.lean proves no theorem';
  }
  if (!existsSync(join(dir, 'contract.json'))) out.contract = 'no contract.json';
  if (!existsSync(join(dir, 'i18n'))) out.docs = 'no i18n/';
  else {
    const { errors } = judgeDocs(root, id);
    if (errors.length) out.docs = `${errors.length} defect(s) in i18n/ (node scripts/i18n.mjs)`;
  }
  return out;
}

function readOpenGoals(root) {
  const file = join(root, OPEN_GOALS);
  const open = existsSync(file) ? parse(readFileSync(file, 'utf8'))?.open ?? [] : [];
  return new Set((Array.isArray(open) ? open : Object.keys(open)).map((g) => g?.algorithm ?? g?.id ?? g));
}

/** The list of what is still owed, and the parts that cannot apply, each with its reason. */
export function readOwed(root) {
  const file = join(root, OWED);
  if (!existsSync(file)) return null;
  const doc = parse(readFileSync(file, 'utf8')) ?? {};
  return { owed: doc.owed ?? {}, exempt: doc.exempt ?? {} };
}

/** Every live algorithm against the list: what is refused, and why. */
export function judge(root, live, coverage, listed = readOwed(root)) {
  const errors = [];
  const { owed, exempt } = listed ?? { owed: {}, exempt: {} };
  if (!listed) errors.push(`no ${OWED}`);
  const ids = new Set(live);
  for (const id of [...Object.keys(owed), ...Object.keys(exempt)]) {
    if (!ids.has(id)) errors.push(`${OWED}: ${id} is not a live algorithm`);
  }
  const openGoals = readOpenGoals(root);
  const found = {};
  for (const id of [...live].sort()) {
    const gaps = owes(root, id, coverage, openGoals);
    const known = new Set(owed[id] ?? []);
    for (const p of known) if (!PARTS.includes(p)) errors.push(`${OWED}: ${id} lists ${p}, which is not a part`);
    for (const [p, why] of Object.entries(exempt[id] ?? {})) {
      if (!PARTS.includes(p)) errors.push(`${OWED}: ${id} exempts ${p}, which is not a part`);
      else if (String(why ?? '').trim().length < SHORTEST_WHY) errors.push(`${OWED}: ${id} exempts ${p} without a reason`);
      else if (!gaps[p]) errors.push(`${OWED}: ${id} has ${p}; take its exemption out`);
      delete gaps[p];
    }
    for (const [p, why] of Object.entries(gaps)) if (!known.has(p)) errors.push(`${id}: ${p}: ${why}`);
    for (const p of known) if (PARTS.includes(p) && !gaps[p]) errors.push(`${OWED}: ${id} no longer owes ${p}; run just algo complete --write`);
    if (Object.keys(gaps).length) found[id] = PARTS.filter((p) => gaps[p]);
  }
  const count = Object.fromEntries(PARTS.map((p) => [p, Object.values(found).filter((g) => g.includes(p)).length]));
  return { errors, found, count, live: ids.size, complete: ids.size - Object.keys(found).length };
}

/** The list with what is no longer owed taken out; it never adds, except to seed a list there is none of. */
export function shrink(listed, found) {
  if (!listed) return { owed: found, exempt: {} };
  const owed = {};
  for (const [id, parts] of Object.entries(listed.owed)) {
    const left = parts.filter((p) => found[id]?.includes(p));
    if (left.length) owed[id] = left;
  }
  return { owed, exempt: listed.exempt };
}

export function owedText({ owed, exempt }) {
  const rows = Object.keys(owed).sort().map((id) => `  ${id}: [${owed[id].join(', ')}]`);
  const free = Object.keys(exempt).sort().flatMap((id) => [`  ${id}:`, ...Object.entries(exempt[id]).map(([p, why]) => `    ${p}: ${JSON.stringify(why)}`)]);
  return `# What each live algorithm that predates the rule still owes (ADR 0042, rule project.algorithm-complete).
# A shrink-only list: \`just algo complete --write\` takes out what is there now and adds nothing. An
# algorithm it does not name is complete, and the gate refuses it otherwise. \`exempt\` names a part
# that cannot apply to an algorithm, with the reason; it is written by hand and reviewed.
owed:${rows.length ? `\n${rows.join('\n')}` : ' {}'}
exempt:${free.length ? `\n${free.join('\n')}` : ' {}'}
`;
}
