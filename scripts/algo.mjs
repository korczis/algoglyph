#!/usr/bin/env node
// The algorithm folders' tooling (ADR 0021, rule project.algorithm-folder); `just algo <verb>`.
// One library (scripts/lib/algo.mjs) behind every verb.
//
//   check [id] [--verbose] [--json]   every folder and every live algorithm against the schema,
//                                     the ratchet and the missing-parts report; exit 1 on a new
//                                     non-conforming algorithm, a stale baseline, a broken or
//                                     stale folder, or a stale docs/ALGORITHM-SCHEMA.md
//   sync [id]                         write the derived manifests and the schema's docs
//   new <id> --title <t> --taxonomy <wing/shelf> --engine <e>   scaffold a conforming folder
//   migrate <id>... [--dry-run] [--guard <ref>]...   git mv an algorithm's scattered files into
//                                     its folder and rewrite every import and path to them
//   baseline [--seed]                 shrink the ratchet's baseline to what still fails (only
//                                     --seed, with no baseline yet, may write a first one)
//   bench <id>                        run the folder's benchmarks (test/support/bench.ts)
//   schema-doc [--check]              write (or check) docs/ALGORITHM-SCHEMA.md
//
// Exit 0 ok, 1 a refusal, 2 a usage error.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BASELINE, baselineText, checkAll, checkOne, loadContext, migrate, missingTally, ratchet,
  readBaseline, scaffold, SCHEMA_DOC, schemaDoc, syncManifest,
} from './lib/algo.mjs';
import { folderEntries, folderIds } from './lib/folders.mjs';

const ROOT = resolve(process.env.ALGO_ROOT ?? join(dirname(fileURLToPath(import.meta.url)), '..'));
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opts = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []));
// options that take a value; every other --flag stands alone
const VALUED = ['--title', '--taxonomy', '--engine', '--guard'];
const positional = args.filter((a, i) => !a.startsWith('--') && !VALUED.includes(args[i - 1]));
const verb = positional[0] ?? 'check';
const say = (m) => console.log(`algo: ${m}`);
function die(code, msg) { console.error(`algo: ${msg}`); process.exit(code); }

/** Write a file of the repository, making its directory. */
function put(rel, text) {
  mkdirSync(dirname(join(ROOT, rel)), { recursive: true });
  writeFileSync(join(ROOT, rel), text);
}

function schemaDocStale() {
  const file = join(ROOT, SCHEMA_DOC);
  return !existsSync(file) || readFileSync(file, 'utf8') !== schemaDoc(ROOT);
}

const describeOne = (r) => [
  `${r.id} (${r.status ?? 'no entry'}): ${r.conform ? 'conforms' : 'does not conform'}`,
  ...r.errors.map((e) => `  error: ${e}`),
  ...(r.required.length ? [`  missing, required: ${r.required.join(', ')}`] : []),
  ...(r.optional.length ? [`  missing, optional: ${r.optional.join(', ')}`] : []),
  ...r.scattered.map((s) => `  outside its folder (${s.part}): ${s.path}`),
];

if (verb === 'check') {
  const ctx = loadContext(ROOT);
  const id = positional[1];
  if (id) {
    if (!ctx.ids.has(id) && !folderIds(ROOT).includes(id)) die(2, `${id} is neither a catalogue entry nor a folder`);
    const r = checkOne(ctx, id);
    if (flag('--json')) console.log(JSON.stringify(r, null, 2));
    else for (const l of describeOne(r)) console.log(l);
    process.exit(r.conform ? 0 : 1);
  }
  const results = checkAll(ctx);
  const baseline = readBaseline(ROOT);
  const v = ratchet(results, baseline);
  const tally = missingTally(results, ctx.schema);
  const folders = results.filter((r) => r.folder).length;
  if (flag('--json')) {
    console.log(JSON.stringify({ folders, ...v, missing: tally, results }, null, 2));
  } else {
    say(`${folders} folder(s); ${v.live} live algorithm(s): ${v.conform} conform, `
      + `${v.failing.length} do not, ${(baseline ?? []).length} in the baseline ${BASELINE} (it may only shrink)`);
    say(`parts missing across the folders: ${Object.entries(tally).map(([p, n]) => `${p} ${n}`).join(', ')}`);
    if (flag('--verbose')) for (const r of results.filter((x) => !x.conform)) for (const l of describeOne(r)) console.log(l);
  }
  let bad = 0;
  if (ctx.catalogueErrors.length) { bad++; console.error(`algo: the catalogue has ${ctx.catalogueErrors.length} error(s); see npm run catalogue`); }
  if (baseline === null) { bad++; console.error(`algo: no ${BASELINE}; run just algo baseline --seed once`); }
  for (const rid of v.refused) {
    bad++;
    console.error(`algo: refused: ${rid} is live and not in a conforming folder, and the baseline does not list it (a new algorithm conforms from its first commit; just algo migrate ${rid})`);
    for (const l of describeOne(results.find((r) => r.id === rid))) console.error(l);
  }
  for (const rid of v.broken) {
    bad++;
    for (const l of describeOne(results.find((r) => r.id === rid))) console.error(l);
  }
  if (v.stale.length) { bad++; console.error(`algo: the baseline is stale: ${v.stale.join(', ')} conform(s) now or left; run just algo baseline to shrink it`); }
  if (schemaDocStale()) { bad++; console.error(`algo: ${SCHEMA_DOC} is stale; run just algo schema-doc`); }
  if (bad) process.exit(1);
} else if (verb === 'sync') {
  const ctx = loadContext(ROOT);
  const ids = positional[1] ? [positional[1]] : folderEntries(ROOT).map((e) => e.id);
  let wrote = 0;
  for (const id of ids) if (syncManifest(ctx, id)) { wrote++; say(`wrote algorithms/${id}/algorithm.toml`); }
  if (schemaDocStale()) { put(SCHEMA_DOC, schemaDoc(ROOT)); say(`wrote ${SCHEMA_DOC}`); }
  say(`${ids.length} manifest(s), ${wrote} written`);
} else if (verb === 'new') {
  const id = positional[1];
  if (!id) die(2, 'usage: new <id> --title "<t>" --taxonomy <wing/shelf> --engine <e>');
  try {
    for (const f of scaffold(ROOT, id, { title: opts('--title')[0], taxonomy: opts('--taxonomy')[0], engine: opts('--engine')[0] })) say(`wrote ${f}`);
  } catch (e) { die(2, e.message); }
  say(`next: the plate (plate/plate.ts) or the package (algorithm.rhai), tests/, then just algo check ${id}`);
} else if (verb === 'migrate') {
  const ids = positional.slice(1);
  if (!ids.length) die(2, 'usage: migrate <id>... [--dry-run] [--guard <ref>]...');
  for (const id of ids) {
    try {
      const r = migrate(ROOT, id, { dryRun: flag('--dry-run'), guard: opts('--guard') });
      const verbWord = flag('--dry-run') ? 'would move' : 'moved';
      for (const m of r.moves) say(`${verbWord} ${m.from} -> ${m.to}`);
      for (const f of r.edits) say(`${flag('--dry-run') ? 'would rewrite' : 'rewrote'} ${f}`);
      for (const f of r.wrote) say(`wrote ${f}`);
      say(`${id}: ${r.moves.length} file(s) ${verbWord}, ${r.edits.length} rewritten`);
    } catch (e) { die(e.code === 'guard' ? 1 : 2, e.message); }
  }
} else if (verb === 'baseline') {
  const ctx = loadContext(ROOT);
  const failing = ratchet(checkAll(ctx), []).failing;
  const old = readBaseline(ROOT);
  if (old === null && !flag('--seed')) die(1, `no ${BASELINE}; seeding writes every failing id, run just algo baseline --seed`);
  if (old !== null && flag('--seed')) die(1, `${BASELINE} exists; the baseline only shrinks (just algo baseline)`);
  const next = old === null ? failing : old.filter((id) => failing.includes(id));
  put(BASELINE, baselineText(next));
  say(`${BASELINE}: ${next.length} id(s)${old === null ? ' (seeded)' : `, ${old.length - next.length} removed`}`);
} else if (verb === 'bench') {
  const id = positional[1];
  if (!id || !existsSync(join(ROOT, 'algorithms', id, 'benches'))) die(2, `usage: bench <id>, an id whose folder has benches/ (${id ?? 'none given'})`);
  const r = spawnSync('npx', ['vitest', 'run', `algorithms/${id}/benches`], { cwd: ROOT, stdio: 'inherit', env: { ...process.env, ALGO_BENCH: '1' } });
  process.exit(r.status ?? 1);
} else if (verb === 'schema-doc') {
  if (flag('--check')) {
    if (schemaDocStale()) die(1, `${SCHEMA_DOC} is stale; run just algo schema-doc`);
    say(`${SCHEMA_DOC} is current`);
  } else {
    put(SCHEMA_DOC, schemaDoc(ROOT));
    say(`wrote ${SCHEMA_DOC}`);
  }
} else die(2, `unknown verb ${verb}`);
