// The files only the Rust CLI writes, carried as one patch for a machine that cannot afford a cargo
// build. CI's validate job runs `write` when it fails (it has the toolchain and a fresh target), and
// uploads the patch as the artifact `cargo-derived`; a contributor runs `fetch <run id>`, which
// downloads it and applies it to the working tree. Nothing else is written: the patch is limited to
// the paths the two writers own, so another failed step's leftovers never travel with it.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export const ARTIFACT = 'cargo-derived';
export const PATCH = 'cargo-derived.patch';
const CLI = ['run', '--quiet', '--locked', '-p', 'algoglyph-cli', '--'];
// each writer and the paths it owns (crates/algoglyph-cli: capabilities.rs, algorithms.rs)
export const WRITERS = [
  { args: ['capabilities', 'export'], paths: ['public/capabilities.json'] },
  { args: ['algorithms', 'readme'], paths: [':(glob)algorithms/*/README.md'] },
];
export const PATHSPEC = WRITERS.flatMap((w) => w.paths);

/** Run a command, return its standard output; a non-zero exit throws. */
export const exec = (cmd, args) => execFileSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });

/** The files a git patch changes, in its order. */
export function patchFiles(patch) {
  return [...patch.matchAll(/^diff --git a\/(\S+) b\//gm)].map((m) => m[1]);
}

/** Regenerate every cargo-derived file and write their change to `out`; no change writes no file. */
export function write(out, run = exec) {
  for (const w of WRITERS) run('cargo', [...CLI, ...w.args]);
  const patch = run('git', ['diff', '--binary', '--', ...PATHSPEC]);
  if (!patch.trim()) return [];
  writeFileSync(out, patch);
  return patchFiles(patch);
}

/** Download the `cargo-derived` artifact of a CI run and apply it to the working tree. */
export function fetch(runId, run = exec) {
  if (!/^\d+$/.test(String(runId))) throw new Error(`a run id is a number, not ${runId}`);
  const dir = mkdtempSync(join(tmpdir(), 'cargo-derived-'));
  try {
    run('gh', ['run', 'download', String(runId), '--name', ARTIFACT, '--dir', dir]);
    const file = join(dir, PATCH);
    if (!existsSync(file)) throw new Error(`run ${runId} uploaded no ${PATCH}: its cargo-derived files were current`);
    run('git', ['apply', '--whitespace=nowarn', file]);
    return patchFiles(readFileSync(file, 'utf8'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const USAGE = 'usage: node scripts/cargo-derived.mjs write <patch> | fetch <run id>';

/** The command line: returns the exit code (0 done, 1 refused, 2 usage) and reports through `log`. */
export function main(argv, { run = exec, log = console.log, error = console.error } = {}) {
  const [verb, arg] = argv;
  try {
    if (verb === 'write' && arg) {
      const files = write(arg, run);
      log(files.length ? `cargo-derived: ${files.length} file(s) changed, written to ${arg}: ${files.join(', ')}` : 'cargo-derived: every cargo-derived file is current; no patch');
      return 0;
    }
    if (verb === 'fetch' && arg) {
      const files = fetch(arg, run);
      log(`cargo-derived: applied ${files.length} file(s) from run ${arg}: ${files.join(', ')}; stage them by path`);
      return 0;
    }
  } catch (e) {
    error(`cargo-derived: ${e.message}`);
    return 1;
  }
  error(USAGE);
  return 2;
}
