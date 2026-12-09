#!/usr/bin/env node
// The Lean 4 gate (rule project.lean-proofs): every algorithms/<id>/algorithm.lean is proved by
// the pinned compiler, with no `sorry`, no `admit`, no declared axiom and no axiom beyond Lean's
// own three behind any declaration.
//
//   node scripts/lean.mjs                     the pin, the scan, the headers, `lake build`, the axiom audit
//   node scripts/lean.mjs --check             the pin, the scan and the headers only (no build; the hook)
//   node scripts/lean.mjs --negative-control  plants a `sorry` in a copy and proves that the scan,
//                                             the build and the axiom audit each refuse it
//
// `just lean` and `just lean check` run the first two; `npm run verify` and CI run the first and
// the third.
import { execFileSync, spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ALLOWED_AXIOMS, discover, moduleOf, pinnedVersion, proofs, runningVersion, scan, TOOLCHAIN_FILE,
} from './lib/lean.mjs';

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

/** The scan and the headers of every proof under `root`; returns the proofs. */
function checkText(root) {
  const all = proofs(root);
  const findings = [];
  for (const p of all) {
    findings.push(...scan(p.path, readFileSync(join(root, p.path), 'utf8')).map((f) => `${f.path}:${f.line}: ${f.why}`));
    findings.push(...p.errors.map((e) => `${p.path}: ${e}`));
  }
  return { all, findings };
}

function lake(root, lakeArgs, quiet = false) {
  return spawnSync('lake', lakeArgs, { cwd: root, encoding: 'utf8', stdio: quiet ? 'pipe' : 'inherit' });
}

/**
 * Every declaration of every proof module, with the axioms it depends on (Lean's collectAxioms,
 * through the whole dependency graph), from a Lean program run against the built modules.
 */
function axiomAudit(root, files) {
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
  if (r.status !== 0) return { error: `${r.stdout}${r.stderr}`.trim() };
  const decls = r.stdout.split('\n').filter((l) => l.startsWith('AXIOMS\t')).map((l) => {
    const [, module, name, axs] = l.split('\t');
    return { module, name, axioms: axs ? axs.split(',') : [] };
  });
  const refused = decls.filter((d) => d.axioms.some((a) => !ALLOWED_AXIOMS.includes(a)));
  return { decls, refused };
}

function full(root) {
  const version = checkPin(root);
  const { all, findings } = checkText(root);
  if (findings.length) fail(`refused:\n  ${findings.join('\n  ')}`);
  say(`Lean ${version} (pinned); ${all.length} proof file(s) scanned: no sorry, admit or axiom; headers state what is and is not proved`);
  if (mode === 'check') return;
  const b = lake(root, ['build']);
  if (b.status !== 0) fail('lake build failed (a warning is an error here: see lakefile.lean)');
  const audit = axiomAudit(root, all.map((p) => p.path));
  if (audit.error) fail(`the axiom audit did not run:\n${audit.error}`);
  if (audit.refused.length) {
    fail(`axioms beyond ${ALLOWED_AXIOMS.join(', ')}:\n  `
      + audit.refused.map((d) => `${d.name} (${d.module}) uses ${d.axioms.join(', ')}`).join('\n  '));
  }
  if (!audit.decls.length && all.length) fail('the axiom audit saw no declaration');
  const used = [...new Set(audit.decls.flatMap((d) => d.axioms))].sort();
  const count = all.reduce((n, p) => n + p.theorems.length, 0);
  say(`built; ${count} theorem(s) in ${all.length} file(s); ${audit.decls.length} declaration(s) audited, `
    + `axioms used: ${used.length ? used.join(', ') : 'none'}`);
  for (const p of all) say(`  ${p.id}: ${p.theorems.join(', ')}`);
}

/** Plants a `sorry` in a copy of the proofs and requires each layer of the gate to refuse it. */
function negativeControl() {
  checkPin(ROOT);
  const files = discover(ROOT);
  if (!files.length) fail('no proof to plant a sorry in');
  const tmp = mkdtempSync(join(tmpdir(), 'algoglyph-lean-control-'));
  const results = [];
  try {
    for (const f of ['lakefile.lean', TOOLCHAIN_FILE, ...files]) {
      mkdirSync(dirname(join(tmp, f)), { recursive: true });
      cpSync(join(ROOT, f), join(tmp, f));
    }
    const target = files[0];
    const planted = `${readFileSync(join(tmp, target), 'utf8')}\ntheorem planted_control : 1 = 2 := by\n  sorry\n`;
    writeFileSync(join(tmp, target), planted);

    // 1. the scan
    const s = scan(target, planted);
    results.push(['scan', s.some((f) => f.why.includes('sorry')), s.map((f) => `${f.path}:${f.line}: ${f.why}`).join('; ')]);

    // 2. the build: `declaration uses 'sorry'` is a warning, and the lakefile makes it an error
    const b = lake(tmp, ['build'], true);
    const out = `${b.stdout}${b.stderr}`;
    const said = /declaration uses `?'?sorry/.exec(out)?.[0] ?? 'no sorry message';
    results.push(['build', b.status !== 0 && said !== 'no sorry message', `exit ${b.status}, "${said}"`]);

    // 3. the axiom audit, on a build that lets the warning pass
    const lakefile = join(tmp, 'lakefile.lean');
    writeFileSync(lakefile, readFileSync(lakefile, 'utf8').replace(/moreLeanArgs := #\["-DwarningAsError=true"\]/, 'moreLeanArgs := #[]'));
    const b2 = lake(tmp, ['build'], true);
    if (b2.status !== 0) results.push(['audit', false, `the build without warnings as errors failed: ${b2.stdout}${b2.stderr}`]);
    else {
      const a = axiomAudit(tmp, files);
      const hit = a.refused?.find((d) => d.name.endsWith('planted_control'));
      results.push(['audit', Boolean(hit), hit ? `${hit.name} uses ${hit.axioms.join(', ')}` : (a.error ?? 'not refused')]);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
  for (const [layer, refused, detail] of results) say(`negative control, ${layer}: ${refused ? 'refused' : 'NOT refused'} (${detail})`);
  if (results.length !== 3 || results.some(([, refused]) => !refused)) fail('the negative control was not refused by every layer');
  say('negative control: a planted sorry is refused by the scan, the build and the axiom audit');
}

if (mode === 'control') negativeControl();
else full(ROOT);
