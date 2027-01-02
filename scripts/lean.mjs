#!/usr/bin/env node
// The Lean 4 gate (rule project.lean-proofs): every algorithms/<id>/algorithm.lean is proved by
// the pinned compiler, with no `sorry`, no `admit`, no declared axiom and no axiom beyond Lean's
// own three behind any declaration, except the open goals config/lean-open-goals.yaml lists (each
// printed on every run, each refused once it is proved).
//
//   node scripts/lean.mjs                     the pin, the scan, the headers, `lake build`, the axiom audit
//   node scripts/lean.mjs --check             the pin, the scan and the headers only (no build; the hook)
//   node scripts/lean.mjs --negative-control  in a copy: a planted `sorry` is refused by the scan, the
//                                             build and the axiom audit; an open goal taken off the
//                                             list is refused by the scan and the audit, and a
//                                             proved theorem put on it is refused as proved
//
// `just lean` and `just lean check` run the first two; `npm run verify` and CI run the first and
// the third.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_AXIOMS, auditFailure, auditFindings, checkOpenGoals, discover, moduleOf, OPEN_GOALS_FILE, pinnedVersion,
  proofs, readOpenGoals, runningVersion, scan, TOOLCHAIN_FILE,
} from './lib/lean.mjs';
import { linkPackages, MANIFEST, mathlibFindings, mathlibImports, pinnedPackages, prepareMathlib } from './lib/mathlib.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const mode = args.includes('--negative-control') ? 'control' : args.includes('--check') ? 'check' : 'full';

const say = (s) => console.log(`lean: ${s}`);
function fail(s) {
  console.error(`lean: ${s}`);
  process.exit(1);
}

/** Refuses a compiler other than the pinned one (the tested build is the deployed build). */
function checkPin(root) {
  const pin = readFileSync(join(root, TOOLCHAIN_FILE), 'utf8');
  const want = pinnedVersion(pin);
  if (!want) fail(`${TOOLCHAIN_FILE} must name one release, leanprover/lean4:vX.Y.Z, not "${pin.trim()}"`);
  let line;
  try {
    line = execFileSync('lean', ['--version'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    fail(`no Lean on PATH (${e.code ?? e.message}): install elan (brew install elan-init, or `
      + 'https://github.com/leanprover/elan); it reads lean-toolchain and fetches the pinned compiler');
  }
  const got = runningVersion(line);
  if (got !== want) {
    fail(`the running compiler is Lean ${got ?? '?'} ("${line.trim()}"), the pin is ${want} `
      + `(${TOOLCHAIN_FILE}); run Lean through elan, and remove any \`elan override\` here`);
  }
  return want;
}

/**
 * The scan, the headers and the open-goal list of every proof under `root`; returns the proofs,
 * the open goals and the findings.
 */
function checkText(root) {
  const { goals, errors } = readOpenGoals(root);
  const all = proofs(root, goals);
  const texts = new Map(all.map((p) => [p.path, readFileSync(join(root, p.path), 'utf8')]));
  const findings = [...errors];
  for (const p of all) {
    findings.push(...scan(p.path, texts.get(p.path), goals).map((f) => `${f.path}:${f.line}: ${f.why}`));
    findings.push(...p.errors.map((e) => `${p.path}: ${e}`));
  }
  findings.push(...checkOpenGoals(goals, texts));
  return { all, goals, findings };
}

/** Every listed open goal, printed on every run: the exemption is never silent. */
function printOpenGoals(goals) {
  say(`${goals.length} open goal(s) listed in ${OPEN_GOALS_FILE} (stated, checked, not proved):`);
  for (const g of goals) say(`  OPEN ${g.file} ${g.theorem}: ${g.reason.replace(/\s+/g, ' ').trim()}`);
}

function lake(root, lakeArgs, quiet = false) {
  // the audit prints a line a declaration: past Node's default of 1 MiB the run was killed with no word why
  return spawnSync('lake', lakeArgs, { cwd: root, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit', maxBuffer: 1 << 28 });
}

/**
 * Every declaration of every proof module, with the axioms it depends on (Lean's collectAxioms,
 * through the whole dependency graph), from a Lean program run against the built modules.
 */
function axiomAudit(root, files, goals) {
  const modules = files.map(moduleOf);
  const dir = join(root, '.lake', 'algoglyph-audit');
  mkdirSync(dir, { recursive: true });
  const file = join(dir, 'Audit.lean');
  writeFileSync(file, [
    'import Lean',
    ...modules.map((m) => `import ${m}`),
    'open Lean in',
    '#eval show CoreM Unit from do',
    '  let env ← getEnv',
    `  for m in #[${modules.map((m) => `\`${m}`).join(', ')}] do`,
    '    let some idx := env.getModuleIdx? m | throwError m!"the module {m} is not loaded"',
    '    for c in env.header.moduleData[idx.toNat]!.constNames do',
    '      let axs ← collectAxioms c',
    '      IO.println s!"AXIOMS\\t{m}\\t{c}\\t{",".intercalate (axs.toList.map toString)}"',
    '',
  ].join('\n'));
  const r = lake(root, ['env', 'lean', file], true);
  if (r.status !== 0) return { error: auditFailure(r) };
  const decls = r.stdout.split('\n').filter((l) => l.startsWith('AXIOMS\t')).map((l) => {
    const [, module, name, axs] = l.split('\t');
    return { module, name, axioms: axs ? axs.split(',') : [] };
  });
  return { decls, refused: auditFindings(decls, goals) };
}

function full(root) {
  const version = checkPin(root);
  const { all, goals, findings } = checkText(root);
  const texts = all.map((p) => readFileSync(join(root, p.path), 'utf8'));
  findings.push(...mathlibFindings(pinnedPackages(readFileSync(join(root, MANIFEST), 'utf8')), mathlibImports(texts), version));
  printOpenGoals(goals);
  if (findings.length) fail(`refused:\n  ${findings.join('\n  ')}`);
  say(`Lean ${version} (pinned); ${all.length} proof file(s) scanned: no admit or axiom, no sorry `
    + 'outside the listed open goals; headers state what is and is not proved');
  if (mode === 'check') return;
  try {
    prepareMathlib(root, texts, say);
  } catch (e) {
    fail(`Mathlib is not ready: ${e.message}`);
  }
  const b = lake(root, ['build']);
  if (b.status !== 0) fail('lake build failed (a warning is an error here: see lakefile.lean)');
  const audit = axiomAudit(root, all.map((p) => p.path), goals);
  if (audit.error) fail(`the axiom audit did not run:\n${audit.error}`);
  if (audit.refused.length) {
    fail(`axioms beyond ${ALLOWED_AXIOMS.join(', ')} (sorryAx only behind a listed open goal):\n  `
      + audit.refused.join('\n  '));
  }
  if (!audit.decls.length && all.length) fail('the axiom audit saw no declaration');
  const used = [...new Set(audit.decls.flatMap((d) => d.axioms))].sort();
  const count = all.reduce((n, p) => n + p.theorems.length, 0);
  say(`built; ${count - goals.length} theorem(s) proved and ${goals.length} open in ${all.length} file(s); `
    + `${audit.decls.length} declaration(s) audited, axioms used: ${used.length ? used.join(', ') : 'none'}`);
  for (const p of all) {
    say(`  ${p.id}: ${p.theorems.map((t) => (p.open.includes(t) ? `${t} (OPEN)` : t)).join(', ')}`);
  }
}

/** Copies what the build reads into a fresh directory; returns it. */
function copyTree(files) {
  const tmp = mkdtempSync(join(tmpdir(), 'algoglyph-lean-control-'));
  for (const f of ['lakefile.lean', MANIFEST, TOOLCHAIN_FILE, OPEN_GOALS_FILE, ...files]) {
    mkdirSync(dirname(join(tmp, f)), { recursive: true });
    cpSync(join(ROOT, f), join(tmp, f));
  }
  linkPackages(tmp, realpathSync(join(ROOT, '.lake', 'packages')));
  return tmp;
}

const findingsText = (fs) => fs.join('; ') || 'nothing';

/**
 * The negative controls, each in a copy of the proofs:
 *   1. a `sorry` planted in an unlisted theorem is refused by the scan, the build and the audit;
 *   2. the list is enforced: an open goal taken off it is refused by the scan (its `sorry` and its
 *      marker) and by the audit (its `sorryAx`), with the strict build passing, so it is the list
 *      that refuses; and a proved theorem put on the list is refused as proved.
 */
function negativeControl() {
  checkPin(ROOT);
  const files = discover(ROOT);
  if (!files.length) fail('no proof to plant a sorry in');
  const { goals } = readOpenGoals(ROOT);
  prepareMathlib(ROOT, files.map((f) => readFileSync(join(ROOT, f), 'utf8')), say);
  const results = [];

  // 1. a planted, unlisted sorry
  let tmp = copyTree(files);
  try {
    const target = files.find((f) => !goals.some((g) => g.file === f)) ?? files[0];
    const planted = `${readFileSync(join(tmp, target), 'utf8')}\ntheorem planted_control : 1 = 2 := by\n  sorry\n`;
    writeFileSync(join(tmp, target), planted);

    const s = scan(target, planted, goals);
    results.push(['planted sorry, scan', s.some((f) => f.why.includes('sorry')), s.map((f) => `${f.path}:${f.line}: ${f.why}`).join('; ')]);

    // the build: `declaration uses 'sorry'` is a warning, and the lakefile makes it an error
    const b = lake(tmp, ['build'], true);
    const out = `${b.stdout}${b.stderr}`;
    const said = /declaration uses `?'?sorry/.exec(out)?.[0] ?? 'no sorry message';
    results.push(['planted sorry, build', b.status !== 0 && said !== 'no sorry message', `exit ${b.status}, "${said}"`]);

    // the axiom audit, on a build that lets the warning pass
    const lakefile = join(tmp, 'lakefile.lean');
    writeFileSync(lakefile, readFileSync(lakefile, 'utf8').replace(/moreLeanArgs := #\["-DwarningAsError=true"\]/, 'moreLeanArgs := #[]'));
    const b2 = lake(tmp, ['build'], true);
    if (b2.status !== 0) results.push(['planted sorry, audit', false, `the build without warnings as errors failed: ${b2.stdout}${b2.stderr}`]);
    else {
      const a = axiomAudit(tmp, files, goals);
      const hit = a.refused?.find((d) => d.includes('planted_control'));
      results.push(['planted sorry, audit', Boolean(hit), hit ?? (a.error ?? 'not refused')]);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }

  // 2. the list is enforced
  if (!goals.length) {
    results.push(['open-goal list', true, `no open goal listed in ${OPEN_GOALS_FILE}: nothing to take off`]);
  } else {
    tmp = copyTree(files);
    try {
      const listed = checkText(tmp);
      results.push(['open-goal list, as committed', listed.findings.length === 0,
        `${goals.length} listed goal(s) pass: ${findingsText(listed.findings)}`]);
      const [off, ...rest] = goals;
      const list = join(tmp, OPEN_GOALS_FILE);
      const yaml = readFileSync(list, 'utf8');
      // take the first goal off the list: its sorry is now unlisted
      writeFileSync(list, `version: 1\nopen:\n${rest.map((g) => `  - file: ${g.file}\n    theorem: ${g.theorem}\n    reason: ${JSON.stringify(g.reason)}\n`).join('')}`);
      const unlisted = checkText(tmp).findings.filter((f) => f.startsWith(off.file));
      results.push(['unlisted open goal, scan', unlisted.some((f) => /`sorry`/.test(f)), findingsText(unlisted)]);
      const b = lake(tmp, ['build'], true);
      if (b.status !== 0) results.push(['unlisted open goal, audit', false, `the strict build failed: ${b.stdout}${b.stderr}`]);
      else {
        const a = axiomAudit(tmp, files, rest);
        const hit = a.refused?.find((d) => d.startsWith(`${off.theorem} `));
        results.push(['unlisted open goal, audit', Boolean(hit), hit ?? (a.error ?? 'not refused')]);
        // a proved theorem listed as open is refused by the list check and the audit
        const proved = a.decls?.find((d) => d.module === moduleOf(off.file) && !d.axioms.includes('sorryAx')
          && /_(count|perm)$/.test(d.name));
        if (!proved) results.push(['proved goal listed', false, `no proved theorem in ${off.file} to list`]);
        else {
          const fake = [...goals, { file: off.file, theorem: proved.name, reason: 'control' }];
          writeFileSync(list, `${yaml}  - file: ${off.file}\n    theorem: ${proved.name}\n    reason: control\n`);
          const t = checkText(tmp).findings.filter((f) => f.includes(proved.name.split('.').at(-1)));
          const au = auditFindings(a.decls, fake).filter((f) => f.startsWith(proved.name));
          results.push(['proved goal listed', t.some((f) => /proved/.test(f)) && au.some((f) => /proved/.test(f)),
            `${findingsText(t)}; audit: ${findingsText(au)}`]);
        }
      }
    } finally {
      rmSync(tmp, { recursive: true, force: true });
    }
  }

  for (const [layer, refused, detail] of results) say(`negative control, ${layer}: ${refused ? (layer.includes('as committed') ? 'passed' : 'refused') : 'NOT as required'} (${detail})`);
  if (results.some(([, ok]) => !ok)) fail('a negative control did not hold');
  say('negative controls: a planted sorry is refused by the scan, the build and the axiom audit; an open '
    + 'goal off the list is refused by the scan and the audit; a proved goal on the list is refused');
}

if (mode === 'control') negativeControl();
else full(ROOT);
