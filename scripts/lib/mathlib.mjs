// Mathlib for the Lean proofs (rule project.lean-uses-mathlib): one pinned release, one copy on a
// machine, and only the compiled modules the proofs import.
//
// A whole compiled Mathlib is several GB, and Lake keeps one per checkout. Here every checkout's
// .lake/packages is a link to one store per release, the packages are fetched at the manifest's
// commits without their history, and Mathlib's own cache tool downloads the imported modules
// (with what they import) already compiled. Nothing of Mathlib is compiled here.
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const MANIFEST = 'lake-manifest.json';

/** The Mathlib modules a proof imports, in order, each once. */
export function mathlibImports(texts) {
  const found = new Set();
  for (const text of texts) {
    for (const m of text.matchAll(/^(?:public\s+)?import\s+(Mathlib(?:\.[\w«»-]+)*)\s*$/gm)) found.add(m[1]);
  }
  return [...found].sort();
}

/** The packages the manifest pins: name, url, commit and the release asked for. */
export function pinnedPackages(manifest) {
  return (JSON.parse(manifest).packages ?? []).map((p) => ({ name: p.name, url: p.url, rev: p.rev, inputRev: p.inputRev }));
}

/** What is wrong with the pin or the imports; the compiler's version is `lean`. */
export function mathlibFindings(packages, imports, lean) {
  const out = [];
  const mathlib = packages.find((p) => p.name === 'mathlib');
  if (!mathlib) out.push(`${MANIFEST} pins no mathlib (lake update)`);
  else if (mathlib.inputRev !== `v${lean}`) out.push(`${MANIFEST} pins mathlib ${mathlib.inputRev}, the compiler is Lean ${lean}: use the release v${lean}`);
  for (const p of packages) if (!/^[0-9a-f]{40}$/.test(p.rev ?? '')) out.push(`${MANIFEST} pins ${p.name} to no commit`);
  if (imports.includes('Mathlib')) out.push('`import Mathlib` loads the whole library: import the modules the proof uses');
  return out;
}

export const storeOf = (release, env = process.env) => join(env.LEAN_PACKAGE_STORE ?? join(homedir(), '.cache', 'algoglyph-lean'), release, 'packages');

function run(cmd, args, cwd) {
  const r = spawnSync(cmd, args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(' ')} (${cwd}): ${(r.stderr || r.stdout || r.error?.message || '').trim().slice(-2000)}`);
  return r.stdout.trim();
}

/** Link the checkout's .lake/packages to the store; a real folder there is Lake's own and is kept. */
export function linkPackages(root, store) {
  mkdirSync(store, { recursive: true });
  mkdirSync(join(root, '.lake'), { recursive: true });
  const link = join(root, '.lake', 'packages');
  const at = lstatSync(link, { throwIfNoEntry: false });
  if (at && !at.isSymbolicLink() && readdirSync(link).length) return false;
  if (at) rmSync(link, { recursive: true });
  symlinkSync(store, link);
  return true;
}

/** Fetch one package at its commit, without history; the rename makes a half fetch invisible. */
export function fetchPackage(store, { name, url, rev }) {
  const dir = join(store, name);
  if (existsSync(dir) && run('git', ['rev-parse', 'HEAD'], dir) === rev) return false;
  const tmp = mkdtempSync(join(store, `.${name}-`));
  run('git', ['init', '-q'], tmp);
  run('git', ['remote', 'add', 'origin', url], tmp);
  run('git', ['fetch', '-q', '--depth', '1', 'origin', rev], tmp);
  run('git', ['checkout', '-q', '--detach', 'FETCH_HEAD'], tmp);
  rmSync(dir, { recursive: true, force: true });
  renameSync(tmp, dir);
  return true;
}

/** Everything `lake build` needs of Mathlib under `root`; `say` reports what was done. */
export function prepareMathlib(root, texts, say) {
  const packages = pinnedPackages(readFileSync(join(root, MANIFEST), 'utf8'));
  const release = packages.find((p) => p.name === 'mathlib').inputRev;
  const store = storeOf(release);
  linkPackages(root, store);
  const fetched = packages.filter((p) => fetchPackage(join(root, '.lake', 'packages'), p)).map((p) => p.name);
  const imports = mathlibImports(texts);
  if (imports.length) run('lake', ['exe', 'cache', 'get', ...imports], root);
  say(`mathlib ${release}: ${packages.length} package(s) at their pinned commits${fetched.length ? `, fetched ${fetched.join(', ')}` : ''}; `
    + `${imports.length} module(s) imported${imports.length ? `: ${imports.join(', ')}` : ''}`);
  return { release, imports, fetched };
}
