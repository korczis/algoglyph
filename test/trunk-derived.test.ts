// Trunk-owned derived outputs (ADR 0035, rule project.trunk-derived): the region parser, the
// carried judgement and every mode of scripts/trunk-derived.mjs, on a fixture repository whose
// generator is a few lines, plus the rule's wiring on this repository.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { authored, authoredText, carriedRefusals, changedRegions, loadConfig, outputs, regionFiles, regions, spans, spliceRegions } from '../scripts/lib/trunk-derived.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { ruleErrors } from '../scripts/lib/contract.mjs';

const ROOT = resolve(__dirname, '..');
const CLI = join(ROOT, 'scripts/trunk-derived.mjs');
const M = { begin: '<!-- d:begin ', end: '<!-- d:end ' };
const doc = (a: string, b = 'B') => `intro\n<!-- d:begin a -->${a}<!-- d:end a -->\nmiddle\n<!-- d:begin b -->${b}<!-- d:end b -->\nend\n`;

describe('the derived regions', () => {
  it('finds each region between its markers', () => {
    expect([...regions(doc('\nA\n'), M)]).toEqual([['a', '\nA\n'], ['b', 'B']]);
    expect(spans('no markers', M)).toEqual([]);
  });
  it('reports a begin without its end as a broken region holding the rest', () => {
    const r = regions('x <!-- d:begin a -->tail', M);
    expect([...r.keys()]).toEqual(['!a']);
    expect(regions('x <!-- d:begin a', M).get('!a')).toBe('<!-- d:begin a');
  });
  it('separates the authored text from the regions', () => {
    expect(authored(doc('\nA\n'), M)).toBe(authored(doc('\nother\n'), M));
    expect(authored(doc('A'), M)).not.toBe(authored(`prose ${doc('A')}`, M));
    expect(authored('x <!-- d:begin a -->tail', M)).toBe('x <!-- d:begin a -->tail');
  });
  it('names the regions that changed, appeared or vanished', () => {
    expect(changedRegions(doc('A'), doc('A'), M)).toEqual([]);
    expect(changedRegions(doc('A'), doc('Z', 'Y'), M)).toEqual(['a', 'b']);
    expect(changedRegions(null, doc('A'), M)).toEqual(['a', 'b']);
  });
  it('takes only the authored text of a regions file as evidence, and any other file whole', () => {
    // the coverage matrix reads the README, and the README is then written from the matrix
    const cfg = { generators: [{ regions: { file: 'README.md', ...M } }, {}] } as never;
    expect(authoredText(cfg, 'README.md', doc('names a tool'))).toBe(authoredText(cfg, 'README.md', doc('')));
    expect(authoredText(cfg, 'docs/A.md', doc('names a tool'))).toContain('names a tool');
  });

  it('splices one text\'s regions into another, keeping its authored text', () => {
    const target = `prose\n${doc('mine', 'mine too')}`;
    expect(spliceRegions(target, doc('theirs'), M)).toBe(`prose\n${doc('theirs')}`);
    expect(spliceRegions(target, 'nothing', M)).toBe(target);
  });
});

describe('the carried judgement', () => {
  const cfg = { branch: 'derive/', generators: [{ name: 'g', outputs: ['out.json'], regions: { file: 'R.md', ...M } }] };
  const files: Record<string, Record<string, string>> = {
    base: { 'out.json': '1', 'R.md': doc('A'), 'src/a.ts': 'a' },
    head: { 'out.json': '2', 'R.md': doc('B'), 'src/a.ts': 'b' },
  };
  const judge = (branch: string, changed: string[], head = files.head) => carriedRefusals({
    cfg, branch, changed, read: (side: string, p: string) => (side === 'base' ? files.base : head)[p] ?? null,
  });
  it('refuses a package branch carrying an output or a region', () => {
    expect(judge('feature/x', ['out.json', 'src/a.ts']).join()).toMatch(/out.json: trunk-owned/);
    expect(judge('feature/x', ['R.md'])[0]).toMatch(/derived region\(s\) a changed/);
  });
  it('lets a package branch change code and the authored text', () => {
    expect(judge('feature/x', ['src/a.ts'])).toEqual([]);
    expect(judge('feature/x', ['R.md'], { ...files.head, 'R.md': `prose ${doc('A')}` })).toEqual([]);
  });
  it('lets a derive branch carry the outputs and regions, and nothing else', () => {
    expect(judge('derive/1', ['out.json', 'R.md'])).toEqual([]);
    expect(judge('derive/1', ['src/a.ts'])[0]).toMatch(/carries only the trunk-owned outputs/);
    expect(judge('derive/1', ['R.md'], { ...files.head, 'R.md': `prose ${doc('B')}` })[0]).toMatch(/only the derived regions/);
  });
  it('reads this repository\'s configuration', () => {
    const real = loadConfig(ROOT);
    expect(outputs(real)).toContain('public/capability-coverage.json');
    expect(regionFiles(real).map((r: { file: string }) => r.file)).toEqual(['README.md']);
    expect(regions(readFileSync(join(ROOT, 'README.md'), 'utf8'), regionFiles(real)[0]).size).toBeGreaterThan(3);
  });
});

// ---- the CLI on a fixture repository -----------------------------------------------------------

const GEN = `import { readFileSync, writeFileSync } from 'node:fs';
const src = readFileSync('src.txt', 'utf8');
const want = src.toUpperCase();
const doc = readFileSync('R.md', 'utf8');
const i = doc.indexOf(' -->', doc.indexOf('<!-- d:begin ')) + 4;
const j = doc.indexOf('<!-- d:end ');
const next = doc.slice(0, i) + '\\n' + src + doc.slice(j);
if (process.argv.includes('--check')) process.exit(readFileSync('out.txt', 'utf8') === want && next === doc ? 0 : 1);
writeFileSync('out.txt', want); writeFileSync('R.md', next);
`;
const CONFIG = (check = '[node, gen.mjs, --check]') => `branch: derive/
generators:
  - name: fixture generator
    write: [node, gen.mjs]
    check: ${check}
    outputs: [out.txt]
    regions: { file: R.md, begin: '<!-- d:begin ', end: '<!-- d:end ' }
`;

const dirs: string[] = [];
afterEach(() => { for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true }); });

function fixture(config = CONFIG(), opts: { git?: boolean; modules?: boolean } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'trunk-derived-test-'));
  dirs.push(dir);
  mkdirSync(join(dir, 'config'));
  writeFileSync(join(dir, 'config/trunk-derived.yaml'), config);
  writeFileSync(join(dir, 'gen.mjs'), GEN);
  writeFileSync(join(dir, 'src.txt'), 'hello');
  writeFileSync(join(dir, 'out.txt'), 'stale');
  writeFileSync(join(dir, 'R.md'), 'intro\n<!-- d:begin r -->\nold<!-- d:end r -->\n');
  if (opts.modules) mkdirSync(join(dir, 'node_modules'));
  if (opts.git !== false) {
    git(dir, 'init', '-q', '-b', 'main');
    git(dir, 'add', '.');
    git(dir, 'commit', '-q', '-m', 'chore: fixture');
  }
  return dir;
}
const git = (dir: string, ...a: string[]) => {
  const r = spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd: dir, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr);
  return r.stdout;
};
const cli = (dir: string, ...a: string[]) => {
  const r = spawnSync('node', [CLI, '--root', dir, ...a], { encoding: 'utf8', env: { ...process.env, GITHUB_HEAD_REF: '' } });
  return { code: r.status, out: r.stdout + r.stderr };
};

describe('scripts/trunk-derived.mjs', () => {
  it('refuses a usage it does not know', () => {
    const dir = fixture();
    expect(cli(dir).code).toBe(2);
    expect(cli(dir, '--write', '--check').code).toBe(2);
    expect(cli(dir, '--nope').out).toMatch(/unknown argument --nope/);
    expect(cli(dir, '--carried', '--base').out).toMatch(/--base needs a value/);
    expect(cli(dir, '--carried').out).toMatch(/--carried needs --base/);
    expect(cli(dir, '--carried', '--base', 'no-such-rev').code).toBe(2);
  });
  it('refuses a configuration without a branch, generators or a command', () => {
    for (const [cfg, why] of [['generators: []', /no branch prefix/], ['branch: derive/', /no generators/],
      ['branch: derive/\ngenerators: [{ name: g, write: [x] }]', /a generator has no check/]] as const) {
      const dir = mkdtempSync(join(tmpdir(), 'trunk-derived-cfg-'));
      dirs.push(dir);
      mkdirSync(join(dir, 'config'));
      writeFileSync(join(dir, 'config/trunk-derived.yaml'), cfg);
      expect(() => loadConfig(dir)).toThrow(why);
    }
  });
  it('checks, writes, and then checks clean', () => {
    const dir = fixture();
    const stale = cli(dir, '--check');
    expect(stale.code).toBe(1);
    expect(stale.out).toMatch(/stale on this tree: fixture generator/);
    expect(cli(dir, '--write').code).toBe(0);
    expect(readFileSync(join(dir, 'out.txt'), 'utf8')).toBe('HELLO');
    expect(cli(dir, '--check').out).toMatch(/every trunk-owned output is its derivation/);
  });
  it('reports a generator that fails to write', () => {
    const dir = fixture();
    rmSync(join(dir, 'src.txt'));
    const r = cli(dir, '--write');
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/failed: fixture generator/);
  });
  it('refuses a package branch that carries an output, and lets a derive branch carry it', () => {
    const dir = fixture();
    git(dir, 'checkout', '-q', '-b', 'feature/pkg');
    writeFileSync(join(dir, 'out.txt'), 'carried');
    git(dir, 'commit', '-qam', 'feat: carry');
    const refused = cli(dir, '--carried', '--base', 'main');
    expect(refused.code).toBe(1);
    expect(refused.out).toMatch(/out.txt: trunk-owned/);
    expect(refused.out).toMatch(/1 refusal\(s\) for branch feature\/pkg/);
    const ok = cli(dir, '--carried', '--base', 'main', '--branch', 'derive/1');
    expect(ok.code).toBe(0);
    expect(ok.out).toMatch(/carries only trunk-owned outputs/);
    expect(cli(dir, '--carried', '--base', 'main', '--head', 'main').out).toMatch(/carries no trunk-owned output/);
  });
  it('restores the outputs and regions of a base, keeping the authored text', () => {
    const dir = fixture();
    writeFileSync(join(dir, 'out.txt'), 'edited');
    writeFileSync(join(dir, 'R.md'), 'my prose\n<!-- d:begin r -->\nnew<!-- d:end r -->\n');
    expect(cli(dir, '--restore', '--base', 'HEAD').code).toBe(0);
    expect(readFileSync(join(dir, 'out.txt'), 'utf8')).toBe('stale');
    expect(readFileSync(join(dir, 'R.md'), 'utf8')).toBe('my prose\n<!-- d:begin r -->\nold<!-- d:end r -->\n');
    git(dir, 'rm', '-q', 'out.txt');
    git(dir, 'commit', '-qm', 'chore: drop');
    writeFileSync(join(dir, 'out.txt'), 'back');
    cli(dir, '--restore', '--base', 'HEAD');
    expect(existsSync(join(dir, 'out.txt'))).toBe(false);
  });
  it('passes its negative control on a working generator, in a throwaway worktree', () => {
    const dir = fixture(CONFIG(), { modules: true });
    const r = cli(dir, '--negative-control');
    expect(r.out).not.toMatch(/NOT AS EXPECTED/);
    expect(r.code).toBe(0);
    expect(git(dir, 'worktree', 'list').trim().split('\n')).toHaveLength(1);
  });
  it('fails its negative control when the check cannot see a stale output', () => {
    const r = cli(fixture(CONFIG('[node, -e, "0"]')), '--negative-control');
    expect(r.code).toBe(1);
    expect(r.out).toMatch(/NOT AS EXPECTED: a stale output of the fixture generator is refused/);
  });
  it('fails its negative control outside a git checkout', () => {
    expect(cli(fixture(CONFIG(), { git: false }), '--negative-control').code).not.toBe(0);
  });
});

describe('the rule', () => {
  it('names a validator that every gate runs', () => {
    expect(ruleErrors(ROOT, '.ai/repo/rules/project/trunk-derived.v1.md')).toEqual([]);
  });
});
