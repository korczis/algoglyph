#!/usr/bin/env node
// The Algorithm Contract gate (rule project.algorithm-contract, ADR 0031).
//
//   node scripts/contract.mjs                    judge every contract: schema, registry ids, the package,
//                                                the derived README, the cases, the Lean file, contract.json
//   node scripts/contract.mjs --base <rev>       the same, and the two lists that only shrink hold no package
//                                                that <rev> did not list (lib/refused-requests.mjs, lib/refusals.mjs)
//   node scripts/contract.mjs --write            compile algorithms/<id>/contract.json (npm run contract) and the
//                                                link from a refusal to the precondition it breaks (lib/refusals.mjs)
//   node scripts/contract.mjs --negative-control refuse each planted defect, on copies (run in verify and CI)
//
// Exit 0 ok, 1 a refusal, 2 a usage error. The checks that run the Rhai (an always-true check()
// caught by the independent oracle) are test/contract.test.ts and the browser audit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { ALGORITHMS, committed, compile, contractedIds, MODULES_FILE, modulesSource, negativeControls, verify, writeCaseTheorems } from './lib/contract.mjs';
import { REFUSALS, refusalControls, refusalErrors, writeRefusals } from './lib/refusals.mjs';
import { shrinkWithout, WITHOUT, withoutControls, withoutErrors } from './lib/refused-requests.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const say = (m) => console.log(`contract: ${m}`);
const fail = (m, code = 1) => { console.error(`contract: ${m}`); process.exit(code); };
const at = args.indexOf('--base');
const base = at < 0 ? null : args.splice(at, 2)[1];
if (at >= 0 && !base) fail('--base needs a commit', 2);
if (args.some((a) => !['--write', '--negative-control', '--check'].includes(a))) fail(`unknown argument ${args.join(' ')}`, 2);

const ids = contractedIds(ROOT);
if (args.includes('--write')) {
  // the registry modules are discovered: rewrite the derived list, and re-run when it changed so this process sees the new ids
  const want = modulesSource(ROOT);
  const have = existsSync(join(ROOT, MODULES_FILE)) ? readFileSync(join(ROOT, MODULES_FILE), 'utf8') : '';
  if (want !== have) {
    writeFileSync(join(ROOT, MODULES_FILE), want);
    say(`wrote ${MODULES_FILE}`);
    execFileSync(process.execPath, [process.argv[1], ...args], { stdio: 'inherit' });
    process.exit(0);
  }
  let bad = 0;
  for (const id of ids) {
    const derived = writeCaseTheorems(ROOT, id);
    if (derived) say(`wrote ${derived}`);
    const { contract, errors } = compile(ROOT, id, committed(ROOT, id));
    if (!contract) { for (const e of errors) console.error(`  ${e}`); bad++; continue; }
    const file = join(ROOT, ALGORITHMS, id, 'contract.json');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(contract, null, 2)}\n`);
    say(`wrote ${ALGORITHMS}/${id}/contract.json (version ${contract.version}, ${contract.digest})`);
  }
  if (bad) fail(`${bad} contract(s) did not compile`);
  const { rows, pruned, errors } = writeRefusals(ROOT);
  say(`wrote ${REFUSALS} (${Object.keys(rows).length} package(s))${pruned.length ? `; no longer waiting: ${pruned.join(', ')}` : ''}`);
  const brought = shrinkWithout(ROOT);
  if (brought.length) say(`${WITHOUT}: took out ${brought.join(', ')}`);
  if (errors.length) { for (const e of errors) console.error(`  ${e}`); fail(`${errors.length} refusal(s) without a precondition`); }
} else if (args.includes('--negative-control')) {
  if (!ids.length) fail('no contract to plant a defect in');
  const results = ids.flatMap((id, i) => negativeControls(ROOT, id, { global: i === 0 }));
  const planted = [...refusalControls(ROOT), ...withoutControls(ROOT)];
  results.push(...planted);
  for (const r of results) say(`${r.refused ? 'ok     ' : 'FAILED '} ${r.name}`);
  const bad = results.filter((r) => !r.refused);
  if (bad.length) { for (const b of bad) console.error(`  ${b.name}: ${b.errors.join(' | ') || 'not refused'}`); fail(`${bad.length} control(s) not refused`); }
  say(`${results.length - ids.length - 2} planted defect(s) refused across ${ids.length} package(s)`);
} else {
  const errors = [...verify(ROOT), ...refusalErrors(ROOT, base), ...withoutErrors(ROOT, base)];
  if (errors.length) { for (const e of errors) console.error(`  ${e}`); fail(`${errors.length} refusal(s)`); }
  say(`${ids.length} contract(s) hold: ${ids.join(', ')}`);
}
