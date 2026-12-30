// The entry scaffold (`npm run catalogue -- new`, scripts/catalogue.mjs): run in a temporary copy
// of the tree it reads, it writes a v2 entry in the field order of an authored v2 entry, tagged
// with its shelf the way that shelf's live entries tag themselves, and the result passes
// `catalogue --check`, as a planned entry (after the plan is regenerated) and as a --kernel one.
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadCatalogue, testMentions } from '../scripts/lib/catalogue.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { INPUTS_FILE, inputsText } from '../scripts/lib/inputs.mjs';

type Node = { key: string; id: string; title: string; children: string[] };
type Entry = { taxonomy: string; status: string; tags: string[] };

const root = process.cwd();
// what loadCatalogue and the plan read; the copy is written to, the repository never is
const TREE = ['catalogue', 'algorithms', 'scripts', 'src', 'test', 'public', 'crates', 'config', '.ai/repo/project'];
let copy = '';

const catalogue = (...args: string[]) =>
  spawnSync('node', ['scripts/catalogue.mjs', ...args], { cwd: copy, encoding: 'utf8' });
const frontMatter = (id: string) => {
  const text = readFileSync(join(copy, 'catalogue/entries', `${id}.md`), 'utf8');
  return parseYaml(text.split('---\n')[1]) as Record<string, unknown>;
};

// the oracle: per shelf, how many of its live entries carry its id and its title, lowercased
const { model } = loadCatalogue(root, { code: false }) as { model: { nodes: Node[]; entries: Entry[] } };
const shelves = model.nodes.filter((n) => !n.children.length).map((n) => {
  const live = model.entries.filter((e) => e.taxonomy === n.key && e.status === 'live');
  const count = (t: string) => live.filter((e) => e.tags.some((x) => String(x).toLowerCase() === t)).length;
  const id = n.id.toLowerCase();
  const title = n.title.toLowerCase();
  return { key: n.key, id, title, byId: count(id), byTitle: count(title) };
});
const documented: string[] = parseYaml(readFileSync(join(root, 'catalogue/maturity.yaml'), 'utf8'))
  ?.documented ?? [];

const ORDER = ['id', 'title', 'taxonomy', 'status', 'engine', 'schema', 'tags'];

describe('what the tests name', () => {
  it('is a plate, a kernel path the id begins, or a describe, each whole', () => {
    const named = testMentions(`import a from '../algorithms/one/plate/x'; import b from '../src/plates/plates/two/plate';
      import c from '../src/kernels/sorting/three-way'; describe('four: it', f); describe("five", f); describe('sixth', f);`) as (engine: string, id: string) => boolean;
    for (const id of ['one', 'two', 'four', 'five']) expect(named('grid', id), id).toBe(true);
    expect([named('sorting', 'three'), named('sorting', 'three-way'), named('graph', 'three'), named('sorting', 'way')]).toEqual([true, true, false, false]);
    expect([named('grid', 'six'), named('grid', 'on'), named('grid', '')]).toEqual([false, false, false]);
  });
});

describe('catalogue new', () => {
  beforeAll(() => {
    copy = mkdtempSync(join(tmpdir(), 'algoglyph-catalogue-new-'));
    for (const p of TREE) {
      mkdirSync(join(copy, p, '..'), { recursive: true });
      // a crate's build folder is no input, and a gigabyte of it took the hook past its time
      cpSync(join(root, p), join(copy, p), { recursive: true, filter: (from) => basename(from) !== 'target' });
    }
    symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));
    // six thousand small files: seconds of disk on a busy host, so the hook has a test's own limit
  }, 120_000);
  afterAll(() => { if (copy) rmSync(copy, { recursive: true, force: true }); });

  it('scaffolds a planned v2 entry tagged by its shelf id where the shelf tags itself so', () => {
    const shelf = shelves.find((s) => s.byId > s.byTitle);
    expect(shelf, 'a shelf whose live entries carry its id more than its title').toBeDefined();
    const r = catalogue('new', 'scaffold-planned', '--title', 'Scaffold planned',
      '--taxonomy', shelf!.key, '--engine', 'graph');
    expect(r.status, r.stderr).toBe(0);
    const fm = frontMatter('scaffold-planned');
    expect(Object.keys(fm)).toEqual(ORDER);
    expect(fm).toEqual({ id: 'scaffold-planned', title: 'Scaffold planned', taxonomy: shelf!.key,
      status: 'planned', engine: 'graph', schema: 'algoglyph.entry/v2', tags: [shelf!.id] });

    // a planned entry changes the derived plan: regenerated, the copy passes the full check
    expect(catalogue('plan', '--write').status).toBe(0);
    const check = catalogue('--check');
    expect(check.status, check.stderr).toBe(0);
  });

  it('scaffolds a live v2 entry and its kernel with --kernel, tagged by its shelf title', () => {
    // a wing not yet documented (catalogue/maturity.yaml) accepts a live entry with a stub body
    const shelf = shelves.find((s) => !documented.includes(s.key.split('/')[0]) && s.byId <= s.byTitle
      && s.id !== s.title);
    expect(shelf, 'an undocumented shelf that tags itself by its title, or by neither').toBeDefined();
    const r = catalogue('new', 'scaffold-live', '--title', 'Scaffold live',
      '--taxonomy', shelf!.key, '--engine', 'numeric', '--kernel');
    expect(r.status, r.stderr).toBe(0);
    const fm = frontMatter('scaffold-live');
    expect(Object.keys(fm)).toEqual(ORDER);
    expect(fm).toMatchObject({ status: 'live', engine: 'numeric', schema: 'algoglyph.entry/v2',
      tags: [shelf!.title] });
    expect(existsSync(join(copy, 'src/kernels/numeric/scaffold-live.ts'))).toBe(true);

    // a live entry no Rhai package backs joins the derived backfill (ADR 0020): regenerated, the
    // copy still lacks what its plate takes, which only a run of the plate can say (#69)
    expect(r.stdout).toContain('`npm run inputs`');
    expect(catalogue('plan', '--write').status).toBe(0);
    const bare = catalogue('--check');
    expect(bare.status).toBe(1);
    expect(bare.stderr).toContain('scaffold-live.md: catalogue/inputs.json has no record of what its plate takes; run `npm run inputs`');
    const file = join(copy, INPUTS_FILE);
    writeFileSync(file, inputsText({ ...JSON.parse(readFileSync(file, 'utf8')), 'scaffold-live': { controls: [], takes: [] } }));
    const check = catalogue('--check');
    expect(check.status, check.stderr).toBe(0);
  });

  it('refuses a taxonomy that is not a shelf, and writes nothing', () => {
    const wing = model.nodes.find((n) => n.children.length)!.key;
    const r = catalogue('new', 'scaffold-wing', '--title', 'On a wing', '--taxonomy', wing,
      '--engine', 'graph');
    expect(r.status).toBe(2);
    expect(r.stderr).toContain(`${wing} is not a shelf`);
    expect(existsSync(join(copy, 'catalogue/entries/scaffold-wing.md'))).toBe(false);
  });
});
