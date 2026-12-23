// The "callable N of M" gate (issue #56, scripts/lib/callable.mjs, scripts/capability-matrix.mjs
// --callable): the floor is read from the commit a change starts from, a fall is refused with the
// entries it lost, a rise passes, and a base that cannot be read never passes.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { callableAt, callableFacet, callableOf, callableRefusal, defaultBase } from '../scripts/lib/callable.mjs';
import { toolTargets, type CapabilityLike } from '../scripts/lib/algorithm-tools.mjs';
import { CATALOGUE } from '../src/core/catalogue';

const dirs: string[] = [];
afterAll(() => { for (const d of dirs) rmSync(d, { recursive: true, force: true }); });

const git = (dir: string, ...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=/dev/null', ...a], { cwd: dir, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout.trim();
};
const repo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'callable-'));
  dirs.push(dir);
  git(dir, 'init', '-q', '-b', 'main');
  return dir;
};
const commit = (dir: string, files: Record<string, string>) => {
  for (const [p, t] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, p)), { recursive: true });
    writeFileSync(join(dir, p), t);
  }
  git(dir, 'add', '.');
  git(dir, 'commit', '-q', '-m', 'chore: fixture');
  return git(dir, 'rev-parse', 'HEAD');
};
const entry = (status: string) => `---\nid: x\nstatus: ${status}\n---\n\nstatus: live\n`;
const rhai = (id: string) => ({ id: `algoglyph.${id}`, cell: { origin: { kind: 'rhai', path: `algorithms/${id}/algorithm.rhai` } } });
const kernel = (id: string, catalogue: string[]) => ({ id, catalogue, cell: { origin: { kind: 'rust' } } });
const registry = (...capabilities: object[]) => ({ 'public/capabilities.json': JSON.stringify({ capabilities }) });

describe('the callable entries at a commit', () => {
  const dir = repo();
  const first = commit(dir, {
    ...registry(rhai('gcd'), kernel('algoglyph.k', ['flat', 'planned', 'nowhere', 'bare']), kernel('algoglyph.lab.sorting', [])),
    'algorithms/gcd/README.md': entry('live'), 'catalogue/entries/flat.md': entry('live'),
    'catalogue/entries/planned.md': entry('planned'), 'catalogue/entries/bare.md': 'status: live\n',
    'catalogue/entries/no-tool.md': entry('live'),
  });

  it('counts live entries with a tool of their own, by the front matter and never the body', () => {
    expect(callableAt(dir, first)).toEqual(['gcd', 'flat']);
  });

  it('starts from the first parent on main, and from the merge base with origin/main on a branch', () => {
    expect(() => defaultBase(dir)).toThrow('no base commit');
    const second = commit(dir, { 'algorithms/gcd/README.md': entry('planned') });
    expect(defaultBase(dir)).toBe(first);
    expect(callableAt(dir, second)).toEqual(['flat']);
    git(dir, 'update-ref', 'refs/remotes/origin/main', second);
    expect(defaultBase(dir)).toBe(first);
    commit(dir, { 'a.txt': 'a' });
    commit(dir, { 'b.txt': 'b' });
    expect(defaultBase(dir)).toBe(second);
  });

  it('throws on a commit it cannot read, and on one without a registry', () => {
    expect(() => callableAt(dir, 'no-such-rev')).toThrow('cannot be read');
    const bare = repo();
    commit(bare, { 'a.txt': 'a' });
    expect(() => callableAt(bare, 'HEAD')).toThrow('public/capabilities.json cannot be read');
  });
});

describe('the refusal', () => {
  it('names what was lost when the figure falls, and passes when it holds or rises', () => {
    expect(callableRefusal(['a'], ['a', 'b'])).toBe('callable over MCP fell from 2 to 1: no tool, or no longer live: b');
    expect(callableRefusal(['a', 'b'], ['a', 'b'])).toBeNull();
    expect(callableRefusal(['a', 'b'], ['a'])).toBeNull();
  });
});

describe('the gate on this repository', () => {
  const { ids, live } = callableOf(CATALOGUE);
  const run = (env: Record<string, string>, ...a: string[]) => {
    const r = spawnSync('node', ['scripts/capability-matrix.mjs', '--callable', ...a], { encoding: 'utf8', env: { ...process.env, ...env } });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  // a base made of this tree's own registry and callable entries, plus `more` that this tree lacks
  const base = (more: string[]) => {
    const dir = repo();
    const { capabilities } = JSON.parse(readFileSync('public/capabilities.json', 'utf8')) as { capabilities: CapabilityLike[] };
    const of = new Set([...ids, ...more]);
    const rev = commit(dir, {
      ...registry(...capabilities.filter((c) => toolTargets(c).length), ...more.map(rhai)),
      ...Object.fromEntries([...of].map((id) => [`catalogue/entries/${id}.md`, entry('live')])),
    });
    return { rev, env: { GIT_DIR: resolve(dir, '.git') } };
  };

  it('has one source: the facet the page #/try-mcp lists', () => {
    expect(ids).toBe(callableFacet(CATALOGUE)?.entries);
    expect(ids.length).toBeGreaterThan(0);
    expect(live).toBeGreaterThanOrEqual(ids.length);
    expect(callableOf({ entries: [], facets: [] })).toEqual({ ids: [], live: 0 });
  });

  it('passes against its own figure, and refuses one more at the base by name', () => {
    const same = base([]);
    const ok = run(same.env, '--base', same.rev);
    expect(ok.code, ok.err).toBe(0);
    expect(ok.out).toContain(`callable: ${ids.length} of ${live} live entries`);
    const higher = base(['planted-plate']);
    const fell = run(higher.env, '--base', higher.rev);
    expect(fell.code).toBe(1);
    expect(fell.err).toContain('FAIL callable');
    expect(fell.err).toContain('no longer live: planted-plate');
  }, 120_000);

  it('exits 2 when the base is missing or unreadable', () => {
    expect(run({}, '--base').code).toBe(2);
    const gone = run({}, '--base', 'no-such-rev');
    expect(gone.code).toBe(2);
    expect(gone.err).toContain('cannot be read');
  }, 60_000);

  it('states the figure and what it means in the README region', () => {
    const readme = readFileSync('README.md', 'utf8');
    const at = (edge: string) => readme.indexOf(`<!-- algoglyph:derived:${edge} counts -->`);
    const region = readme.slice(at('begin'), at('end'));
    expect(region).toContain(`#/try-mcp">Callable over MCP: ${ids.length} of ${live} live plates</a>`);
    expect(region).toContain('answers the plate\'s own computation');
  });
});
