#!/usr/bin/env node
// The Algorithm Contract gate (rule project.algorithm-contract, ADR 0031).
//
//   node scripts/contract.mjs                    judge every contract: schema, registry ids, the package,
//                                                the derived README, the cases, the Lean file, contract.json
//   node scripts/contract.mjs --write            compile algorithms/<id>/contract.json (npm run contract)
//   node scripts/contract.mjs --negative-control refuse each planted defect, on copies (run in verify and CI)
//
// Exit 0 ok, 1 a refusal, 2 a usage error. The checks that run the Rhai (an always-true check()
// caught by the independent oracle) are test/contract.test.ts and the browser audit.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALGORITHMS, committed, compile, contractedIds, negativeControls, verify } from './lib/contract.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const say = (m) => console.log(`contract: ${m}`);
const fail = (m, code = 1) => { console.error(`contract: ${m}`); process.exit(code); };
if (args.some((a) => !['--write', '--negative-control', '--check'].includes(a))) fail(`unknown argument ${args.join(' ')}`, 2);

const ids = contractedIds(ROOT);
if (args.includes('--write')) {
  let bad = 0;
  for (const id of ids) {
    const { contract, errors } = compile(ROOT, id, committed(ROOT, id));
    if (!contract) { for (const e of errors) console.error(`  ${e}`); bad++; continue; }
    const file = join(ROOT, ALGORITHMS, id, 'contract.json');
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(contract, null, 2)}\n`);
    say(`wrote ${ALGORITHMS}/${id}/contract.json (version ${contract.version}, ${contract.digest})`);
  }
  if (bad) fail(`${bad} contract(s) did not compile`);
} else if (args.includes('--negative-control')) {
  const id = ids[0];
  if (!id) fail('no contract to plant a defect in');
  const results = negativeControls(ROOT, id);
  for (const r of results) say(`${r.refused ? 'ok     ' : 'FAILED '} ${r.name}`);
  const bad = results.filter((r) => !r.refused);
  if (bad.length) { for (const b of bad) console.error(`  ${b.name}: ${b.errors.join(' | ') || 'not refused'}`); fail(`${bad.length} control(s) not refused`); }
  say(`${results.length - 1} planted defect(s) refused`);
} else {
  const errors = verify(ROOT);
  if (errors.length) { for (const e of errors) console.error(`  ${e}`); fail(`${errors.length} refusal(s)`); }
  say(`${ids.length} contract(s) hold: ${ids.join(', ')}`);
}
