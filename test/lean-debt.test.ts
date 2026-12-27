// The Lean debt gate (scripts/lean-debt.mjs, rule project.lean-debt-is-paid): its judgement, and
// the command on throwaway repositories.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { judgeDebt, methodOf, OWED, owingLean } from '../scripts/lib/lean-debt.mjs';

const TOOL = resolve('scripts/lean-debt.mjs');
const list = (...ids: string[]) => `owed:\n${ids.map((id) => `  ${id}: [docs, lean]\n`).join('')}  z: [docs]\n`;

describe('the judgement', () => {
  it('reads who owes a proof', () => {
    expect([...owingLean(list('a', 'b'))]).toEqual(['a', 'b']);
    expect([...owingLean('')]).toEqual([]);
    expect([...owingLean(undefined)]).toEqual([]);
  });
  it('takes the method and the plate for a change, not what is derived', () => {
    expect(methodOf('algorithms/a/plate/engine.ts')).toBe('a');
    expect(methodOf('algorithms/a/algorithm.rhai')).toBe('a');
    expect(methodOf('algorithms/a/cases.json')).toBe('a');
    for (const p of ['algorithms/a/algorithm.toml', 'algorithms/a/README.md', 'src/a/plate/x.ts', '']) expect(methodOf(p)).toBeNull();
  });
  it('refuses a touched debtor and a new one, and names what is paid', () => {
    expect(judgeDebt(list('a', 'b'), list('a', 'b'), ['algorithms/a/plate/p.ts']).errors).toEqual([expect.stringContaining('a is changed')]);
    expect(judgeDebt(list('a'), list('a', 'b'), []).errors).toEqual([expect.stringContaining('b is put on the list')]);
    expect(judgeDebt(list('a', 'b'), list('b'), ['algorithms/a/plate/p.ts'])).toEqual({ errors: [], owing: 1, paid: ['a'] });
  });
});

describe('the command', () => {
  const run = (cwd: string, ...args: string[]) => spawnSync('node', [TOOL, ...args], { cwd, encoding: 'utf8' });
  function repository(second: Record<string, string>): string {
    const root = mkdtempSync(join(tmpdir(), 'lean-debt-'));
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a], { cwd: root });
    const commit = (files: Record<string, string>) => {
      for (const [rel, text] of Object.entries(files)) {
        mkdirSync(dirname(join(root, rel)), { recursive: true });
        writeFileSync(join(root, rel), text);
      }
      git('add', '.');
      git('commit', '-qm', 'x');
    };
    git('init', '-q');
    commit({ [OWED]: list('a', 'b'), 'algorithms/a/plate/p.ts': '1' });
    commit(second);
    return root;
  }
  it('refuses a change to a debtor and passes one that pays', () => {
    const bad = repository({ 'algorithms/a/plate/p.ts': '2' });
    const good = repository({ 'algorithms/a/plate/p.ts': '2', [OWED]: list('b') });
    const refused = run(bad, '--base', 'HEAD^1');
    expect(refused.status).toBe(1);
    expect(refused.stderr).toContain('a is changed');
    const passed = run(good, '--base', 'HEAD^1');
    expect(passed.status).toBe(0);
    expect(passed.stdout).toContain('pays 1 (a)');
    expect(run(good, '--base', 'nowhere').status).toBe(2);
    for (const r of [bad, good]) rmSync(r, { recursive: true });
  });
  it('needs a base, and its own control holds', () => {
    expect(run('.').status).toBe(2);
    const control = run('.', '--negative-control');
    expect(control.status).toBe(0);
    expect(control.stdout).not.toContain('WRONGLY');
  });
});
