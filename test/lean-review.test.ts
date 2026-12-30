// The gate on independent readings of the Lean proofs (rule project.lean-proofs-are-reviewed).
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { isProof, judgeReviews, recordOf, reviewErrors, sha256 } from '../scripts/lib/lean-review.mjs';

const GATE = resolve(__dirname, '../scripts/lean-review.mjs');
const PROOF = 'theorem t : True := trivial\n';
const record = (over: Record<string, unknown> = {}) =>
  JSON.stringify({ proof: sha256(PROOF), author: 'anthropic/a', reviewer: 'openai/b', reviewed: '2026-12-27', verdict: 'STRONG', says: 'x', ...over });

describe('a review record', () => {
  it('is asked of every proof, wherever it lies, and lies beside it', () => {
    expect(['algorithms/a/algorithm.lean', 'proofs/a/proof.lean', 'proofs/a.lean', 'proofs/a/more.lean'].map((p) => isProof(p) && recordOf(p)))
      .toEqual(['algorithms/a/proof-review.yaml', 'proofs/a/proof-review.yaml', 'proofs/a.proof-review.yaml', 'proofs/a/more.proof-review.yaml']);
    expect(['algorithms/a/cases.lean', 'lakefile.lean', 'proofs/a/proof-review.yaml'].filter(isProof)).toEqual([]);
  });
  it('passes when another vendor found this text strong', () => {
    expect(reviewErrors('algorithms/a/algorithm.lean', PROOF, record({ open: [{ point: 'p', why: 'w' }] }))).toEqual([]);
  });
  it.each([
    [null, 'is missing'],
    ['a: [', 'is not YAML'],
    ['', 'another text'],
    [record({ proof: 'x' }), 'another text'],
    [record({ reviewer: 'codex' }), 'vendor/model'],
    [record({ reviewer: 'anthropic/b' }), 'both from anthropic'],
    [record({ reviewed: 'today' }), 'is a date'],
    [record({ verdict: 'FINE' }), 'verdict is one of'],
    [record({ verdict: 'WEAK' }), 'the verdict is WEAK'],
    [record({ says: '' }), 'says is empty'],
    [record({ open: [{ point: 'p' }] }), 'a point and a why'],
  ])('is refused: %s', (text, why) => {
    expect(reviewErrors('algorithms/a/algorithm.lean', PROOF, text).join('\n')).toContain(why);
  });
  it('is not asked of a proof the change removes', () => {
    expect(judgeReviews(['algorithms/a/algorithm.lean', ''], () => null)).toEqual({ judged: [], errors: [] });
  });
});

describe('the gate', () => {
  it.each(['algorithms/a/algorithm.lean', 'proofs/a/proof.lean', 'proofs/a.lean'])('refuses the unread proof %s in a commit, passes the read one, and rejects a bad call', (proof) => {
    const root = mkdtempSync(join(tmpdir(), 'lean-review-'));
    const git = (...a: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', ...a], { cwd: root });
    const gate = (...a: string[]) => spawnSync('node', [GATE, ...a], { cwd: root, encoding: 'utf8' });
    git('init', '-q');
    git('commit', '-q', '--allow-empty', '-m', 'base');
    mkdirSync(dirname(join(root, proof)), { recursive: true });
    writeFileSync(join(root, proof), PROOF);
    git('add', '.');
    git('commit', '-qm', 'proof');
    expect(gate('--base', 'HEAD^1')).toMatchObject({ status: 1, stderr: expect.stringContaining('no other model has read it') });
    writeFileSync(join(root, recordOf(proof)), record());
    git('add', '.');
    git('commit', '-q', '--amend', '--no-edit');
    expect(gate('--base', 'HEAD^1')).toMatchObject({ status: 0, stdout: expect.stringContaining('1 proof(s) changed') });
    expect(gate('--base', 'nowhere').status).toBe(2);
    expect(gate().status).toBe(2);
    rmSync(root, { recursive: true });
  });
  it('has a negative control', () => {
    expect(spawnSync('node', [GATE, '--negative-control'], { encoding: 'utf8' })).toMatchObject({ status: 0, stdout: expect.not.stringContaining('WRONGLY') });
  });
});
