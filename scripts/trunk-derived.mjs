#!/usr/bin/env node
// Trunk-owned derived outputs (ADR 0035, rule project.trunk-derived; config/trunk-derived.yaml).
//
//   node scripts/trunk-derived.mjs --write       regenerate every output in place (npm run derive);
//                                                every CI build runs it before its gates
//   node scripts/trunk-derived.mjs --check       exit 1 naming each generator whose committed output
//                                                is not its derivation (the trunk check)
//   node scripts/trunk-derived.mjs --carried --base <rev> [--head <rev>] [--branch <name>]
//                                                exit 1 when a pull request carries an output (or a
//                                                derive branch carries anything else)
//   node scripts/trunk-derived.mjs --restore [--base <rev>]
//                                                put the outputs and README regions of <rev>
//                                                (default origin/main) back into the work tree
//   node scripts/trunk-derived.mjs --negative-control
//                                                prove each refusal: carried outputs and regions,
//                                                a derive branch carrying code, and a stale output
//                                                in a throwaway worktree
//   --root <dir> runs against another checkout (the tests' fixtures).
// Exit 0 ok, 1 a refusal, 2 a usage error.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { carriedRefusals, loadConfig, outputs, regionFiles, spliceRegions } from './lib/trunk-derived.mjs';

const args = process.argv.slice(2);
const MODES = ['--write', '--check', '--carried', '--restore', '--negative-control'];
const VALUED = ['--base', '--head', '--branch', '--root'];
const say = (m) => console.log(`trunk-derived: ${m}`);
const cry = (m) => console.error(`trunk-derived: ${m}`);
const usage = (m) => { cry(m); process.exit(2); };

for (let i = 0; i < args.length; i++) {
  if (VALUED.includes(args[i])) { if (args[i + 1] === undefined) usage(`${args[i]} needs a value`); i++; }
  else if (!MODES.includes(args[i])) usage(`unknown argument ${args[i]} (${[...MODES, ...VALUED].join(', ')})`);
}
const mode = MODES.filter((m) => args.includes(m));
if (mode.length !== 1) usage(`give exactly one of ${MODES.join(', ')}`);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const ROOT = resolve(opt('--root', join(dirname(fileURLToPath(import.meta.url)), '..')));
const cfg = loadConfig(ROOT);

const git = (...a) => spawnSync('git', a, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
const show = (rev, path) => { const r = git('show', `${rev}:${path}`); return r.status === 0 ? r.stdout : null; };

/** Run each generator's `which` command at `root`; the names of those that exited non-zero. */
function run(which, root = ROOT) {
  const failed = [];
  for (const g of cfg.generators) {
    const [cmd, ...rest] = g[which];
    const r = spawnSync(cmd, rest, { cwd: root, stdio: 'inherit' });
    if (r.status !== 0) failed.push(g.name);
  }
  return failed;
}

function carried({ base, head, branch }) {
  const diff = git('diff', '--name-only', '--no-renames', base, head);
  if (diff.status !== 0) usage(`git diff ${base} ${head}: ${diff.stderr.trim()}`);
  const changed = diff.stdout.split('\n').filter(Boolean);
  return carriedRefusals({ cfg, branch, changed, read: (side, path) => show(side === 'base' ? base : head, path) });
}

function restore(base) {
  for (const p of outputs(cfg)) {
    const text = show(base, p);
    if (text === null) rmSync(join(ROOT, p), { force: true });
    else writeFileSync(join(ROOT, p), text);
  }
  for (const r of regionFiles(cfg)) {
    const text = show(base, r.file);
    const here = join(ROOT, r.file);
    if (text !== null && existsSync(here)) writeFileSync(here, spliceRegions(readFileSync(here, 'utf8'), text, r));
  }
}

/** A throwaway worktree of HEAD sharing this checkout's node_modules; removed by the callback's end. */
function withWorktree(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'trunk-derived-'));
  const tree = join(dir, 'tree');
  const add = git('worktree', 'add', '--detach', tree, 'HEAD');
  if (add.status !== 0) { rmSync(dir, { recursive: true, force: true }); throw new Error(`git worktree add: ${add.stderr.trim()}`); }
  try {
    if (existsSync(join(ROOT, 'node_modules'))) symlinkSync(join(ROOT, 'node_modules'), join(tree, 'node_modules'));
    return fn(tree);
  } finally {
    git('worktree', 'remove', '--force', tree);
    rmSync(dir, { recursive: true, force: true });
  }
}

function negativeControl() {
  const results = [];
  const r = regionFiles(cfg)[0];
  const text = (body) => (r ? `authored\n${r.begin}x -->${body}${r.end}x -->\n` : '');
  const files = { base: new Map(), head: new Map() };
  const read = (side, path) => files[side].get(path) ?? null;
  const out = outputs(cfg)[0];
  files.base.set(out, 'old').set('src/x.ts', 'a');
  files.head.set(out, 'new').set('src/x.ts', 'b');
  if (r) { files.base.set(r.file, text('\nold\n')); files.head.set(r.file, text('\nnew\n')); }
  const refuses = (branch, changed, pattern) => carriedRefusals({ cfg, branch, changed, read }).some((e) => pattern.test(e));
  results.push(['a package branch carrying a trunk-owned output', refuses('feature/pkg', [out], /trunk-owned/)]);
  if (r) {
    results.push(['a package branch carrying a derived region', refuses('feature/pkg', [r.file], /derived region/)]);
    files.head.set(r.file, `prose\n${text('\nold\n').slice('authored\n'.length)}`);
    results.push(['a package branch editing the authored text is allowed', !refuses('feature/pkg', [r.file], /./)]);
    results.push(['a derive branch editing the authored text', refuses(`${cfg.branch}x`, [r.file], /only the derived regions/)]);
  }
  results.push(['a derive branch carrying code', refuses(`${cfg.branch}x`, ['src/x.ts'], /carries only/)]);
  results.push(['a derive branch carrying the outputs is allowed', !refuses(`${cfg.branch}x`, [out], /./)]);
  // the trunk check, on a real derivation: fresh outputs pass, a planted byte in each fails
  withWorktree((tree) => {
    const written = run('write', tree);
    results.push(['every generator writes in a throwaway worktree', written.length === 0]);
    results.push(['the fresh outputs pass the trunk check', run('check', tree).length === 0]);
    for (const g of cfg.generators) {
      for (const p of g.outputs) writeFileSync(join(tree, p), `${readFileSync(join(tree, p), 'utf8')}\n`);
      if (g.regions) {
        const f = join(tree, g.regions.file);
        const t = readFileSync(f, 'utf8');
        const i = t.indexOf(' -->', t.indexOf(g.regions.begin)) + 4;
        writeFileSync(f, `${t.slice(0, i)}\nplanted${t.slice(i)}`);
      }
    }
    const stale = run('check', tree);
    for (const g of cfg.generators) results.push([`a stale output of the ${g.name} is refused`, stale.includes(g.name)]);
  });
  let ok = true;
  for (const [name, held] of results) { say(`${held ? 'as expected' : 'NOT AS EXPECTED'}: ${name}`); ok &&= held; }
  return ok;
}

switch (mode[0]) {
  case '--write': {
    const failed = run('write');
    if (failed.length) { cry(`failed: ${failed.join('; ')}`); process.exit(1); }
    say(`regenerated ${outputs(cfg).length} file(s) and ${regionFiles(cfg).map((r) => `${r.file}'s regions`).join(', ') || 'no regions'}; a package pull request does not commit them (ADR 0035)`);
    break;
  }
  case '--check': {
    const failed = run('check');
    if (failed.length) {
      cry(`stale on this tree: ${failed.join('; ')}`);
      cry(`land a pull request from a ${cfg.branch} branch with the output of npm run derive (ADR 0035)`);
      process.exit(1);
    }
    say('every trunk-owned output is its derivation');
    break;
  }
  case '--carried': {
    const base = opt('--base');
    if (!base) usage('--carried needs --base <rev>');
    const branch = opt('--branch', process.env.GITHUB_HEAD_REF || git('rev-parse', '--abbrev-ref', 'HEAD').stdout.trim());
    const refusals = carried({ base, head: opt('--head', 'HEAD'), branch });
    for (const e of refusals) cry(`  ${e}`);
    if (refusals.length) { cry(`${refusals.length} refusal(s) for branch ${branch}`); process.exit(1); }
    say(`branch ${branch} carries ${branch.startsWith(cfg.branch) ? 'only trunk-owned outputs' : 'no trunk-owned output'}`);
    break;
  }
  case '--restore': {
    const base = opt('--base', 'origin/main');
    restore(base);
    say(`restored the trunk-owned outputs and regions of ${base}`);
    break;
  }
  default:
    process.exit(negativeControl() ? 0 : 1);
}
