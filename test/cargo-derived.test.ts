// The cargo-derived patch (scripts/lib/cargo-derived.mjs): CI regenerates the files only the Rust
// CLI writes and keeps their change, limited to the paths those writers own; a contributor applies
// it from a run id. Each command is a fake here, recorded, so no cargo, git or gh runs.
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { ARTIFACT, PATCH, PATHSPEC, exec, fetch, main, patchFiles, write } from '../scripts/lib/cargo-derived.mjs';

const DIFF = [
  'diff --git a/public/capabilities.json b/public/capabilities.json',
  'index 1..2 100644', '--- a/public/capabilities.json', '+++ b/public/capabilities.json', '@@ -1 +1 @@', '-a', '+b',
  'diff --git a/algorithms/dag-path-labels/README.md b/algorithms/dag-path-labels/README.md',
  'index 3..4 100644', '--- a/algorithms/dag-path-labels/README.md', '+++ b/algorithms/dag-path-labels/README.md', '@@ -1 +1 @@', '-c', '+d', '',
].join('\n');

type Call = [string, string[]];
const fake = (answers: Record<string, string | ((args: string[]) => string)> = {}) => {
  const calls: Call[] = [];
  const run = (cmd: string, args: string[]) => {
    calls.push([cmd, args]);
    const a = answers[`${cmd} ${args[0]}`];
    return typeof a === 'function' ? a(args) : a ?? '';
  };
  return { calls, run };
};

let dir = '';
const scratch = () => (dir = mkdtempSync(join(tmpdir(), 'cargo-derived-test-')));
afterEach(() => { if (dir) rmSync(dir, { recursive: true, force: true }); dir = ''; });

describe('the cargo-derived patch', () => {
  it('names the files a patch changes, in order', () => {
    expect(patchFiles(DIFF)).toEqual(['public/capabilities.json', 'algorithms/dag-path-labels/README.md']);
    expect(patchFiles('')).toEqual([]);
  });

  it('runs both writers, then diffs only the paths they own', () => {
    const out = join(scratch(), PATCH);
    const { calls, run } = fake({ 'git diff': DIFF });
    expect(write(out, run)).toEqual(['public/capabilities.json', 'algorithms/dag-path-labels/README.md']);
    expect(calls.map(([c, a]) => `${c} ${a.join(' ')}`)).toEqual([
      'cargo run --quiet --locked -p algoglyph-cli -- capabilities export',
      'cargo run --quiet --locked -p algoglyph-cli -- algorithms readme',
      `git diff --binary -- ${PATHSPEC.join(' ')}`,
    ]);
    expect(PATHSPEC).toEqual(['public/capabilities.json', ':(glob)algorithms/*/README.md']);
    expect(readFileSync(out, 'utf8')).toBe(DIFF);
  });

  it('writes no patch when every derived file is current', () => {
    const out = join(scratch(), PATCH);
    expect(write(out, fake({ 'git diff': '\n' }).run)).toEqual([]);
    expect(existsSync(out)).toBe(false);
  });

  it('downloads the run\'s artifact and applies it, then removes the download', () => {
    let downloaded = '';
    const { calls, run } = fake({
      'gh run': (a) => { downloaded = a[a.indexOf('--dir') + 1]; writeFileSync(join(downloaded, PATCH), DIFF); return ''; },
    });
    expect(fetch('50463797004', run)).toEqual(['public/capabilities.json', 'algorithms/dag-path-labels/README.md']);
    expect(calls[0]).toEqual(['gh', ['run', 'download', '50463797004', '--name', ARTIFACT, '--dir', downloaded]]);
    expect(calls[1]).toEqual(['git', ['apply', '--whitespace=nowarn', join(downloaded, PATCH)]]);
    expect(existsSync(downloaded)).toBe(false);
  });

  it('refuses a run id that is not a number, and a run that uploaded no patch', () => {
    expect(() => fetch('main; rm -rf /', fake().run)).toThrow(/a run id is a number/);
    const { calls, run } = fake();
    expect(() => fetch('1', run)).toThrow(/uploaded no cargo-derived.patch/);
    expect(calls.some(([c]) => c === 'git')).toBe(false);
  });

  it('runs a real command through exec', () => {
    expect(exec('node', ['-e', 'process.stdout.write("hi")'])).toBe('hi');
    expect(() => exec('node', ['-e', 'process.exit(3)'])).toThrow();
  });
});

describe('the command line', () => {
  const io = () => { const out: string[] = []; const err: string[] = []; return { out, err, log: (m: string) => out.push(m), error: (m: string) => err.push(m) }; };

  it('write reports the changed files, or that none changed', () => {
    const out = join(scratch(), PATCH);
    const a = io();
    expect(main(['write', out], { run: fake({ 'git diff': DIFF }).run, ...a })).toBe(0);
    expect(a.out[0]).toMatch(/2 file\(s\) changed, written to .*: public\/capabilities.json, algorithms\/dag-path-labels\/README.md/);
    const b = io();
    expect(main(['write', join(dir, 'other.patch')], { run: fake().run, ...b })).toBe(0);
    expect(b.out[0]).toMatch(/current; no patch/);
  });

  it('fetch reports what it applied, and a refusal exits 1', () => {
    const a = io();
    const run = fake({ 'gh run': (x) => { writeFileSync(join(x[x.indexOf('--dir') + 1], PATCH), DIFF); return ''; } }).run;
    expect(main(['fetch', '7'], { run, ...a })).toBe(0);
    expect(a.out[0]).toMatch(/applied 2 file\(s\) from run 7: .*; stage them by path/);
    const b = io();
    expect(main(['fetch', 'x'], { run, ...b })).toBe(1);
    expect(b.err[0]).toMatch(/cargo-derived: a run id is a number/);
  });

  it('anything else prints the usage and exits 2', () => {
    for (const argv of [[], ['write'], ['fetch'], ['push', '1']]) {
      const a = io();
      expect(main(argv, a)).toBe(2);
      expect(a.err[0]).toMatch(/^usage: node scripts\/cargo-derived.mjs write <patch> \| fetch <run id>/);
    }
  });

  it('the script exits with main\'s code', () => {
    const r = spawnSync('node', ['scripts/cargo-derived.mjs'], { encoding: 'utf8' });
    expect(r.status).toBe(2);
    expect(r.stderr).toMatch(/^usage: /);
  });
});
