#!/usr/bin/env node
// The bilingual documentation gate (rule project.bilingual-algorithm-docs).
//
//   node scripts/i18n.mjs              judge every opted-in package (algorithms/<id>/i18n/), print the
//                                      ledger of every package by locale; exit 1 on any defect
//   node scripts/i18n.mjs --write      render algorithms/<id>/i18n/README.<locale>.md from the model
//   node scripts/i18n.mjs --self-test  plant each defect class in a copy and require its refusal
//   node scripts/i18n.mjs --json       the ledger as JSON
//
// Exit 0 ok, 1 a refusal, 2 a usage error.
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ruleErrors } from './lib/contract.mjs';
import { CODES, format, judge, ledger, optedIn, RULE_FILE, selfTest, sources, write } from './lib/i18n.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** Run the gate with `args` over `root`; returns the exit code, printing through `say` and `cry`. */
export function main(args, root = ROOT, say = (m) => console.log(`i18n: ${m}`), cry = (m) => console.error(`i18n: ${m}`)) {
  const known = ['--write', '--self-test', '--json'];
  const bad = args.filter((a) => !known.includes(a));
  if (bad.length) { cry(`unknown argument ${bad.join(' ')}; one of ${known.join(', ')}`); return 2; }
  const ids = optedIn(root);
  if (args.includes('--write')) {
    const errors = write(root);
    for (const e of errors) cry(`  ${format(e)}`);
    if (errors.length) { cry(`${errors.length} defect(s): no document is rendered from a gap`); return 1; }
    say(`rendered ${ids.length * 2} document(s) for ${ids.join(', ') || 'no package'}`);
    return 0;
  }
  if (args.includes('--self-test')) {
    // the planted defects need a package with every unit kind (a documented parameter): the first that has one
    const id = ids.find((i) => [...sources(root, i).units.keys()].some((k) => k.startsWith('param.'))) ?? ids[0];
    if (!id) { cry('no opted-in package to plant a defect in'); return 1; }
    const results = selfTest(root, id);
    for (const r of results) say(`${r.refused ? 'ok     ' : 'FAILED '} ${r.name}`);
    const failed = results.filter((r) => !r.refused);
    const covered = new Set(results.filter((r) => r.code && r.refused).map((r) => r.code));
    const unplanted = CODES.filter((c) => !covered.has(c));
    for (const f of failed) cry(`  ${f.name}: ${f.errors.join(' | ') || 'not refused'}`);
    if (unplanted.length) cry(`defect class(es) the self-test never saw refused: ${unplanted.join(', ')}`);
    if (failed.length || unplanted.length) return 1;
    say(`${results.length - 1} planted defect(s) refused, all ${CODES.length} classes, on a copy of ${id}`);
    return 0;
  }
  const results = Object.fromEntries(ids.map((id) => [id, judge(root, id)]));
  const l = ledger(root, results);
  if (args.includes('--json')) { console.log(JSON.stringify(l, null, 2)); return Object.values(results).some((r) => r.errors.length) ? 1 : 0; }
  let n = 0;
  for (const e of ruleErrors(root, RULE_FILE)) { cry(`  ${e}`); n++; }
  for (const [id, r] of Object.entries(results)) for (const e of r.errors) { cry(`  ${id} ${format(e)}`); n++; }
  say(`ledger: ${l.packages} algorithm package(s); ${l.optedIn} opted in and judged strictly`);
  say(`  cs: ${l.cs.complete} complete, ${l.cs.incomplete} incomplete, ${l.cs.gap} gap (no i18n/: English only, a fallback is not coverage)`);
  say(`  en: ${l.en.complete} complete, ${l.en.incomplete} incomplete, ${l.en.gap} gap (no i18n/: the derived README is reference only)`);
  if (n) { cry(`${n} defect(s)`); return 1; }
  say(`${ids.length} package(s) hold in every locale: ${ids.join(', ') || 'none yet'}`);
  return 0;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exit(main(process.argv.slice(2)));
