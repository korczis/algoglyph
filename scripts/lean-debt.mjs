#!/usr/bin/env node
// The Lean debt gate (scripts/lib/lean-debt.mjs, rule project.lean-debt-is-paid).
//   --base <ref>         judge the change from <ref> to HEAD (CI: HEAD^1, the merge's trunk side)
//   --negative-control   a touched debtor and a new debtor are refused, a paid one passes
// Exit 0 ok, 1 a refusal, 2 a usage error or a base that cannot be read.
import { spawnSync } from 'node:child_process';
import { judgeDebt, OWED } from './lib/lean-debt.mjs';

const args = process.argv.slice(2);
const say = (m) => console.log(`lean-debt: ${m}`);

function git(...a) {
  const r = spawnSync('git', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) {
    console.error(`lean-debt: git ${a.join(' ')}: ${r.stderr.trim()}`);
    process.exit(2);
  }
  return r.stdout;
}

if (args.includes('--negative-control')) {
  const list = (...ids) => `owed:\n${ids.map((id) => `  ${id}: [lean]\n`).join('')}`;
  const trials = [
    ['a changed algorithm that still owes its proof', list('a', 'b'), list('a', 'b'), ['algorithms/a/plate/plate.ts'], 1],
    ['an algorithm put on the list', list('a'), list('a', 'b'), [], 1],
    ['a changed algorithm whose proof the change brings', list('a', 'b'), list('b'), ['algorithms/a/algorithm.rhai'], 0],
  ];
  let wrong = 0;
  for (const [what, before, after, paths, refusals] of trials) {
    const right = judgeDebt(before, after, paths).errors.length === refusals;
    say(`${what}: ${right ? (refusals ? 'refused' : 'passes') : 'JUDGED WRONGLY'}`);
    if (!right) wrong++;
  }
  process.exit(wrong ? 1 : 0);
}

const base = args[args.indexOf('--base') + 1];
if (!args.includes('--base') || !base) {
  console.error('lean-debt: --base <ref> or --negative-control');
  process.exit(2);
}
const v = judgeDebt(
  git('show', `${base}:${OWED}`),
  git('show', `HEAD:${OWED}`),
  git('diff', '--name-only', '--no-renames', base, 'HEAD', '--', 'algorithms').split('\n'),
);
say(`${v.owing} algorithm(s) owe a Lean proof; this change pays ${v.paid.length}${v.paid.length ? ` (${v.paid.join(', ')})` : ''}`);
for (const e of v.errors) console.error(`lean-debt: refused: ${e}`);
process.exit(v.errors.length ? 1 : 0);
