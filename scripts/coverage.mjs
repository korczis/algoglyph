#!/usr/bin/env node
// The line-coverage gate for new code (the owner's rule: every change ships tests that run every
// line it adds or modifies). It refuses any line of src/ added or changed since a base commit
// that no test ran, by file and line, and prints the written exemptions on every run.
//
//   node scripts/coverage.mjs [--base <ref>] [--v8 <dir>]... [--maps <dir>] [--dist <dir>] [--exempt <file>] [--diff <file>]
//
//   --base    the commit the change is measured from (default origin/main^); the working tree is
//             compared with it, so a change not yet committed is judged as well
//   --v8      a directory of the browser gate's V8 coverage, repeatable (default coverage/v8):
//             AUDIT_COVERAGE=<dir> node scripts/audit-ui.mjs writes it (scripts/lib/v8-coverage.mjs)
//   --maps    the build's source maps (default coverage/maps; vite.config.ts writes them there)
//   --dist    the built site the maps describe (default dist)
//   --exempt  the written exemptions (default config/coverage.yaml)
//   --diff    read the change from a unified diff (git diff -U0) instead of asking git
//
// A line is judged where the build has code for it: a type, a comment or a brace has none. A line
// of code in a file of src/ that no built chunk holds (a module only Node runs, a Web Worker, which
// a page's coverage does not see) is unmeasured, and refused unless the exemptions name the file
// with a reason; its own transpilation says which of its lines are code.
// Exit 0: every changed line of code ran. 1: a line did not, or a file was not measured.
// 2: the inputs are missing or do not belong together.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { transformWithOxc } from 'vite';
import { parse } from 'yaml';
import { changedLines, decodeMappings, glob, judge, JUDGED, lineHits, union } from './lib/coverage-core.mjs';

const args = process.argv.slice(2);
const opt = (name, fallback) => { const i = args.lastIndexOf(name); return i >= 0 ? args[i + 1] : fallback; };
const many = (name) => args.flatMap((a, i) => (a === name ? [args[i + 1]] : []));
const stop = (why) => { console.error(`coverage: ${why}`); process.exit(2); };

const BASE = opt('--base', 'origin/main^');
const V8 = many('--v8').length ? many('--v8') : ['coverage/v8'];
const MAPS = resolve(opt('--maps', 'coverage/maps'));
const DIST = resolve(opt('--dist', 'dist'));
const EXEMPT = opt('--exempt', 'config/coverage.yaml');

// the exemptions, printed whatever the verdict, so none is ever silent
const exempt = existsSync(EXEMPT) ? (parse(readFileSync(EXEMPT, 'utf8'))?.exempt ?? []) : [];
for (const e of exempt) if (!e?.path || !e?.reason) stop(`${EXEMPT}: every exemption names a path and a written reason`);
console.log(`coverage: ${exempt.length} written exemption(s) in ${EXEMPT}${exempt.length ? ':' : ''}`);
for (const e of exempt) console.log(`  ${e.path}: ${e.reason}`);

// the change: the lines added or modified since the base
let diff;
let base = BASE;
if (opt('--diff')) diff = readFileSync(opt('--diff'), 'utf8');
else {
  try { base = execFileSync('git', ['rev-parse', '--verify', `${BASE}^{commit}`], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim(); } catch {
    stop(`the base ${BASE} is not a commit here (a shallow clone needs fetch-depth: 0)`);
  }
  diff = execFileSync('git', ['diff', '--no-color', '--no-ext-diff', '--unified=0', base, '--', 'src'], { encoding: 'utf8', maxBuffer: 1 << 28 });
}
const changed = changedLines(diff);

// what ran: the union of every page of every run
const ran = new Map();
for (const dir of V8) {
  if (!existsSync(dir)) continue;
  for (const f of readdirSync(dir).filter((x) => /^v8-.*\.json$/.test(x))) {
    for (const [script, runs] of Object.entries(JSON.parse(readFileSync(join(dir, f), 'utf8')).scripts ?? {})) ran.set(script, union(ran.get(script) ?? [], runs));
  }
}
if (!ran.size) stop(`no coverage was recorded in ${V8.join(', ')}: run AUDIT_COVERAGE=<dir> node scripts/audit-ui.mjs first`);

// what the build holds: each chunk's code, its map, and the bytes the runs counted
if (!existsSync(join(MAPS, 'assets'))) stop(`no source maps in ${MAPS}: build with npx vite build first`);
const chunks = readdirSync(join(MAPS, 'assets')).filter((m) => m.endsWith('.js.map')).map((m) => {
  const script = `assets/${m.slice(0, -4)}`;
  const file = join(DIST, script);
  if (!existsSync(file)) stop(`${file} is missing: the maps in ${MAPS} are of another build than ${DIST}`);
  return { code: readFileSync(file, 'utf8'), map: JSON.parse(readFileSync(join(MAPS, `${script}.map`), 'utf8')), ran: ran.get(script) ?? null };
});
if (!chunks.some((c) => c.ran)) stop(`no recorded script is a chunk of ${DIST}: the coverage is of another build`);

const hits = lineHits(chunks);
// a file no chunk holds: which of its lines carry code at all, by its own transpilation (a type,
// an interface or a comment carries none, so changing one asks for no test)
const code = new Map();
for (const file of changed.keys()) {
  if (!JUDGED.test(file) || file.endsWith('.d.ts') || hits.has(file) || exempt.some((e) => glob(e.path).test(file)) || !existsSync(file)) continue;
  const out = await transformWithOxc(readFileSync(file, 'utf8'), file, { sourcemap: true });
  code.set(file, new Set(decodeMappings(out.map.mappings).map(([, , , line]) => line + 1)));
}
const v = judge(changed, hits, exempt, JUDGED, code);
for (const e of v.exempted) console.log(`coverage: exempt ${e.file} (${e.lines} changed line(s)): ${e.reason}`);
const text = new Map();
const lineOf = (file, n) => {
  if (!text.has(file)) text.set(file, existsSync(file) ? readFileSync(file, 'utf8').split('\n') : []);
  return (text.get(file)[n - 1] ?? '').trim().slice(0, 100);
};
for (const u of v.untested) console.error(`UNTESTED ${u.file}:${u.line}  ${lineOf(u.file, u.line)}`);
for (const u of v.unmeasured) console.error(`UNMEASURED ${u.file}: lines ${u.lines.join(', ')} (no built chunk holds this file; test it in the page, or exempt it with a reason)`);
const judged = v.tested + v.untested.length;
console.log(`coverage: base ${base.slice(0, 12)} (${BASE}), ${judged} changed line(s) of code in src/, ${v.tested} ran, ${v.untested.length} did not; ${v.unmeasured.length} file(s) unmeasured, ${v.exempted.length} exempt`);
if (v.untested.length || v.unmeasured.length) process.exit(1);
console.log('coverage: ok');
