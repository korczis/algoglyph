#!/usr/bin/env node
// The algorithm inventory and migration ledger (rule project.algorithm-inventory, ADR 0032).
//   node scripts/inventory.mjs            fail when docs/evidence/migration-ledger.json or inventory.json is stale
//   node scripts/inventory.mjs --write    rewrite both (npm run inventory)
//   node scripts/inventory.mjs --baseline write docs/evidence/inventory-baseline.json once; refuses to overwrite
//   node scripts/inventory.mjs --negative-control  a planted missing dimension and a stale ledger are refused
// Exit 0 ok, 1 a refusal, 2 a usage error.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inventory, ledger, DIMENSIONS } from './lib/inventory.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = { inventory: 'docs/evidence/inventory.json', ledger: 'docs/evidence/migration-ledger.json', baseline: 'docs/evidence/inventory-baseline.json' };
const args = process.argv.slice(2);
const say = (m) => console.log(`inventory: ${m}`);
const fail = (m, code = 1) => { console.error(`inventory: ${m}`); process.exit(code); };
if (args.some((a) => !['--write', '--baseline', '--negative-control'].includes(a))) fail(`unknown argument ${args.join(' ')}`, 2);
const json = (v) => `${JSON.stringify(v, null, 2)}\n`;
const put = (p, text) => { mkdirSync(dirname(join(ROOT, p)), { recursive: true }); writeFileSync(join(ROOT, p), text); };

const inv = inventory(ROOT);
const led = ledger(inv);
const line = Object.entries(inv.summary).map(([c, s]) => `${c} ${s.total}`).join(', ');

if (args.includes('--baseline')) {
  if (existsSync(join(ROOT, OUT.baseline))) fail(`${OUT.baseline} exists; a baseline is a before-snapshot and is never rewritten`);
  put(OUT.baseline, json(inv)); say(`baseline written (${line})`); process.exit(0);
}
if (args.includes('--write')) { put(OUT.inventory, json(inv)); put(OUT.ledger, json(led)); say(`wrote ${OUT.inventory} and ${OUT.ledger} (${line})`); process.exit(0); }

const stale = (p, want) => !existsSync(join(ROOT, p)) ? `${p} is missing` : readFileSync(join(ROOT, p), 'utf8') !== want ? `${p} is stale: run npm run inventory` : null;
export function refusals(inv, led, readCommitted) {
  const errs = [];
  for (const [p, v] of [[OUT.inventory, inv], [OUT.ledger, led]]) { const e = readCommitted(p, json(v)); if (e) errs.push(e); }
  for (const i of inv.items) for (const k of DIMENSIONS) {
    const x = i.dimensions[k];
    if (!x || !['real', 'partial', 'missing', 'n/a'].includes(x.status)) errs.push(`${i.id}: dimension ${k} has no valid status`);
    else if (x.status !== 'real' && x.status !== 'missing' && !x.why) errs.push(`${i.id}: ${k} is ${x.status} without a reason`);
  }
  if (!existsSync(join(ROOT, OUT.baseline))) errs.push(`${OUT.baseline} is missing: the before-snapshot is committed`);
  return errs;
}

if (args.includes('--negative-control')) {
  const results = [];
  const bad = structuredClone(inv); delete bad.items[0].dimensions.rhai;
  results.push(['dimension removed', refusals(bad, led, () => null).some((e) => /no valid status/.test(e))]);
  const noWhy = structuredClone(inv); const p = noWhy.items.find((i) => i.class === 'package'); p.dimensions.lean = { status: 'partial' };
  results.push(['partial without a reason', refusals(noWhy, led, () => null).some((e) => /without a reason/.test(e))]);
  results.push(['stale ledger', refusals(inv, led, (p) => (p === OUT.ledger ? `${p} is stale` : null)).some((e) => /stale/.test(e))]);
  let ok = true;
  for (const [n, r] of results) { say(`${r ? 'refused' : 'NOT REFUSED'}: ${n}`); ok &&= r; }
  process.exit(ok ? 0 : 1);
}

const errs = refusals(inv, led, stale);
if (errs.length) { for (const e of errs) console.error(`  ${e}`); fail(`${errs.length} refusal(s)`); }
say(`ok (${line}; ${led.packages.filter((r) => r.state === 'migrated').length}/${led.packages.length} packages migrated)`);
