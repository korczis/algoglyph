// A contracted package shows a request its precondition refuses; those without one are a list that
// only shrinks (issue #56, rule project.algorithm-contract, scripts/lib/refused-requests.mjs).
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { judgeWithout, listAt, shrinkWithout, WITHOUT, withoutControls, withoutErrors } from '../scripts/lib/refused-requests.mjs';

describe('the packages without a refused request', () => {
  it('are those of the list, and each planted defect is refused', () => {
    expect(withoutErrors('.')).toEqual([]);
    for (const c of withoutControls('.')) expect(c.refused, `${c.name}: ${c.errors.join(' | ')}`).toBe(true);
  });

  it('may wait on the list before they are in the tree, and stand there once', () => {
    expect(judgeWithout(new Map([['a', 0], ['b', 1]]), ['a', 'later'], ['a', 'later'])).toEqual([]);
    expect(judgeWithout(new Map([['a', 0]]), ['a', 'a'])).toEqual([`${WITHOUT}: a stands twice`]);
  });
});

describe('the list against a commit', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ag-without-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));
  const git = (...args: string[]) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'core.hooksPath=/dev/null', ...args], { cwd: dir, encoding: 'utf8' });
  const put = (id: string, refused: object[]) => {
    mkdirSync(join(dir, 'algorithms', id), { recursive: true });
    writeFileSync(join(dir, 'algorithms', id, 'cases.json'), JSON.stringify({ cases: [], ...(refused.length ? { refused } : {}) }));
  };

  it('opens freely, then only shrinks', () => {
    git('init', '-q');
    mkdirSync(join(dir, 'config'));
    put('old', []);
    git('add', 'algorithms');
    git('commit', '-qm', 'before the list');
    expect(listAt(dir, 'HEAD')).toBeNull();
    writeFileSync(join(dir, WITHOUT), '# why\nold\n');
    expect(withoutErrors(dir, 'HEAD')).toEqual([]);
    git('add', 'config');
    git('commit', '-qm', 'the list');
    put('new', []);
    expect(withoutErrors(dir, 'HEAD').join()).toContain('algorithms/new/cases.json has no refused request');
    writeFileSync(join(dir, WITHOUT), '# why\nold\nnew\n');
    expect(withoutErrors(dir, 'HEAD')).toEqual([`${WITHOUT}: new was added; the list only shrinks`]);
    put('old', [{ id: 'x' }]);
    put('new', [{ id: 'x' }]);
    expect(shrinkWithout(dir)).toEqual(['old', 'new']);
    expect(readFileSync(join(dir, WITHOUT), 'utf8')).toBe('# why\n');
    expect(withoutErrors(dir, 'HEAD')).toEqual([]);
    expect(() => listAt(dir, 'no-such-commit')).toThrow('no commit no-such-commit');
  });
});
