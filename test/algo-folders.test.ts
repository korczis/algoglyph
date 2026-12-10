// Every algorithm has its own folder (ADR 0021, rule project.algorithm-folder): the TOML the
// manifests are written in, the flow block inferred from a contract, the check and its ratchet,
// the scaffold, the migration's moves and rewrites, the command line's exit codes (the gate's
// negative controls) and the blocks the flow library gains. Refusals run on throwaway
// repositories built from the real schemas; the last block runs the gate on this repository.
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parseToml, stringifyToml, TomlError } from '../src/core/toml';
import { manifests, outputs, packageNode, packageNodes, request, type Manifest } from '../src/flow/packages';
import { library } from '../src/flow/nodes';
import { renderMarkdown } from '../src/ide/markdown';
// @ts-expect-error -- plain ESM shared with the node tooling
import * as algo from '../scripts/lib/algo.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { filesUnder, folderEntries, isEntryReadme, withoutRegion, REGION_BEGIN, REGION_END } from '../scripts/lib/folders.mjs';
import { testClient } from './support/lab';

// ---- fixtures -------------------------------------------------------------------------------

const ENTRY = (id: string, status = 'live', engine = 'custom') =>
  `---\nid: ${id}\ntitle: Entry ${id}\ntaxonomy: w/s\nstatus: ${status}\nengine: ${engine}\ntags: [t]\n---\n\nA summary that is long enough to pass.\n\nReading notes, so a live entry has them.\n`;
const PLATE = (id: string) => `import { helper } from '../_shared/help';\nexport default { id: '${id}', mode: '2d', helper };\n`;

function write(root: string, rel: string, text: string): void {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), text);
}

const git = (root: string, ...args: string[]) => {
  const r = spawnSync('git', args, { cwd: root, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`);
  return r.stdout;
};

/** A repository with the real schemas, one wing and shelf, and the given files; committed. */
function repo(files: Record<string, string> = {}): string {
  const root = mkdtempSync(join(tmpdir(), 'algoglyph-folders-'));
  for (const f of ['catalogue/schema/entry.yaml', 'catalogue/schema/algorithm.yaml', 'catalogue/relations.yaml']) {
    mkdirSync(dirname(join(root, f)), { recursive: true });
    copyFileSync(f, join(root, f));
  }
  write(root, 'catalogue/taxonomy.yaml', 'version: 1\nnodes:\n  - { id: w, title: Wing, summary: A wing for tests., children: [{ id: s, title: Shelf, summary: A shelf for tests. }] }\n');
  write(root, 'catalogue/labs.yaml', 'version: 1\nlabs: []\n');
  write(root, 'catalogue/sources.yaml', 'version: 1\nsources: []\n');
  write(root, 'src/plates/_shared/help.ts', 'export const helper = 1;\n');
  for (const [f, t] of Object.entries(files)) write(root, f, t);
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'add', '-A');
  git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'fixture');
  return root;
}

/** A conforming folder of a live bespoke plate: entry, plate, tests and its manifest. */
function folder(root: string, id: string, { tests = true, manifest = true } = {}): void {
  write(root, `algorithms/${id}/README.md`, ENTRY(id));
  write(root, `algorithms/${id}/plate/plate.ts`, `import { helper } from '../../../src/plates/_shared/help';\nexport default { id: '${id}', mode: '2d', helper };\n`);
  if (tests) write(root, `algorithms/${id}/tests/${id}.test.ts`, `import { it } from 'vitest';\nit('${id}', () => {});\n`);
  if (manifest) algo.syncManifest(algo.loadContext(root), id);
}

const cli = (root: string, ...args: string[]) => spawnSync(process.execPath, ['scripts/algo.mjs', ...args],
  { encoding: 'utf8', env: { ...process.env, ALGO_ROOT: root } });

// ---- TOML -----------------------------------------------------------------------------------

describe('the TOML of the manifests', () => {
  const doc = {
    schema: 'algoglyph.algorithm/v1', n: 3, x: 0.25, big: 1e21, ok: true, list: [1, 2, 3], words: ['a "b"', 'c\\d'],
    skipped: null as unknown as string, parts: { readme: true }, deep: { inner: { k: 'v' } },
    flow: { block: true, inputs: [{ id: 'keys', label: 'Keys', grid: { x: 1, y: [2, 3] } }] },
    'odd key': 'quoted', empty: {},
  };

  it('round-trips what it writes, leaving out null', () => {
    const text = stringifyToml(doc as never, '# header');
    expect(text.startsWith('# header\n\n')).toBe(true);
    const { skipped, ...rest } = doc;
    void skipped;
    expect(parseToml(text)).toEqual(rest);
    expect(text).toContain('[[flow.inputs]]');
    expect(text).toContain('"odd key" = "quoted"');
  });

  it('reads TOML written by hand: comments, literal strings, multi-line arrays, dotted keys', () => {
    const t = parseToml("# top\na.b = 'lit' # trailing\nlist = [\n  1,\n  2, # two\n]\n[t]\nq = \"has # hash\"\n[[arr]]\nv = -1_000\n[[arr]]\nv = 2.5e-3\n");
    expect(t).toEqual({ a: { b: 'lit' }, list: [1, 2], t: { q: 'has # hash' }, arr: [{ v: -1000 }, { v: 0.0025 }] });
  });

  it('refuses what it cannot read, naming the line', () => {
    for (const [text, re] of [
      ['a = ', /line 1: a value is expected/], ['a = 1\na = 2', /line 2: a is defined twice/], ['= 1', /a key is expected/],
      ['a 1', /an = is expected after a key/], ['a = [1 2]', /a , or \] is expected/], ['a = { b = 1 c = 2 }', /a , or \} is expected/],
      ['a = { b 1 }', /an = is expected in an inline table/], ['a = "x', /unterminated string/], ["a = 'x", /unterminated literal/],
      ['a = "\\q"', /escape TOML does not know/], ['[t', /a table header must close/], ['a = 1 b', /unexpected/],
      ['a = 1\n[a]', /a is defined twice/], ['a = 1\n[[a]]', /a is not an array of tables/], ['a = 1\n[a.b]', /a is not a table/],
      ['a = 1\na.b = 2', /a is not a table/],
    ] as [string, RegExp][]) {
      expect(() => parseToml(text), text).toThrow(re);
    }
    expect(() => parseToml('a = 1')).not.toThrow(TomlError);
    expect(() => stringifyToml({ a: Infinity })).toThrow(/a is not a finite number/);
    expect(() => stringifyToml({ a: (() => 1) as never })).toThrow(/a has no TOML form/);
  });

  it('nests a table under an array of tables', () => {
    expect(parseToml('[[a]]\nx = 1\n[a.b]\ny = 2\n[[a]]\nx = 3\n')).toEqual({ a: [{ x: 1, b: { y: 2 } }, { x: 3 }] });
    expect(parseToml('a = {}\nb = []\nc = "\\u00e9"')).toEqual({ a: {}, b: [], c: 'é' });
  });
});

// ---- the flow block, inferred ---------------------------------------------------------------

describe('a flow block inferred from a contract', () => {
  const cap = (input: Record<string, unknown>, output: Record<string, unknown>, params: unknown[] = [], required: string[] = []) => ({
    id: 'algoglyph.x', contract_version: 1,
    input_schema: { properties: input, required }, output_schema: { properties: output },
    cell: { params, views: [], origin: { kind: 'rhai', path: 'algorithms/x/algorithm.rhai', entry: 'x', digest: 'd', check: true }, contract_digest: 'c' },
  });

  it('is a series port for a list of numbers, a parameter for a bounded number, a toggle and a choice', () => {
    const f = algo.inferFlow(cap(
      { keys: { type: 'array', items: { type: 'integer' } }, n: { type: 'integer' }, w: { type: 'number', minimum: 0, maximum: 2 },
        on: { type: 'boolean' }, mode: { type: 'string', enum: ['a', 'b'] }, note: { type: 'string' } },
      { comparisons: { type: 'integer' }, mean: { type: 'number' }, sorted: { type: 'array', items: { type: 'integer' } },
        mean_by_step: { type: 'array', items: { type: 'number' } }, steps: { type: 'array', items: { type: 'object' } } },
      [{ path: 'n', label: 'Keys n', min: 1, max: 9, default: 4 }]));
    expect(f.block).toBe(true);
    expect(f.inputs).toEqual([{ id: 'keys', label: 'Keys', kind: 'series', unit: '1', index: '1', required: false }]);
    expect(f.params).toEqual([
      { key: 'n', label: 'Keys n', kind: 'range', min: 1, max: 9, step: 1, value: 4 },
      { key: 'w', label: 'W', kind: 'range', min: 0, max: 2, step: 0.002, value: 0 },
      { key: 'on', label: 'On', kind: 'toggle', value: false },
      { key: 'mode', label: 'Mode', kind: 'select', options: ['a', 'b'], value: 'a' },
    ]);
    expect(f.outputs).toEqual([
      { id: 'readouts', label: 'Readouts', kind: 'record', fields: ['comparisons', 'mean'] },
      { id: 'sorted', label: 'Sorted', kind: 'series', unit: '1', index: '1' },
      { id: 'meanbystep', from: 'mean_by_step', label: 'Mean by step', kind: 'series', unit: '1', index: '1' },
    ]);
  });

  it('is none for a required field the flow cannot carry, a result with no number, or no capability', () => {
    expect(algo.inferFlow(cap({ edges: { type: 'array', items: { type: 'object' } } }, { n: { type: 'integer' } }, [], ['edges'])))
      .toEqual({ block: false, reason: 'the request field edges (a list of object) has no flow port or parameter yet' });
    expect(algo.inferFlow(cap({ text: { type: 'string' } }, { n: { type: 'integer' } }, [], ['text'])).reason).toMatch(/text \(string\)/);
    expect(algo.inferFlow(cap({ g: {} }, { n: { type: 'integer' } }, [], ['g'])).reason).toMatch(/g \(a value\)/);
    expect(algo.inferFlow(cap({}, { s: { type: 'string' } }))).toEqual({ block: false, reason: 'the result has no numeric field for a port' });
    expect(algo.inferFlow(null)).toEqual({ block: false, reason: 'no capability computes it' });
    expect(algo.inferFlow({ id: 'x' }).reason).toMatch(/no numeric field/);
  });

  it('finds the capability of an entry: a Rhai package naming it, else a Rust one listing it', () => {
    const caps = [{ id: 'r', catalogue: ['a'] }, { id: 'p', cell: { origin: { kind: 'rhai', entry: 'b' } } }];
    expect(algo.capabilityOf('a', caps).id).toBe('r');
    expect(algo.capabilityOf('b', caps).id).toBe('p');
    expect(algo.capabilityOf('c', caps)).toBeNull();
  });
});

// ---- the check and the ratchet --------------------------------------------------------------

describe('the check', () => {
  it('passes a conforming folder and reports its optional parts as missing', () => {
    const root = repo();
    folder(root, 'good');
    const r = algo.checkOne(algo.loadContext(root), 'good');
    expect(r).toMatchObject({ conform: true, errors: [], required: [], scattered: [] });
    expect(r.optional).toEqual(['rhai', 'lean', 'cases', 'contract', 'case_theorems', 'i18n', 'rust', 'benches']);
    const toml = parseToml(readFileSync(join(root, 'algorithms/good/algorithm.toml'), 'utf8'));
    expect(toml).toMatchObject({ id: 'good', status: 'live', engine: 'custom', parts: { readme: true, manifest: true, plate: true, tests: true, lean: false }, flow: { block: false } });
  });

  it('refuses a stale or missing manifest, a stray file, an empty part and a missing test', () => {
    const root = repo();
    folder(root, 'a');
    writeFileSync(join(root, 'algorithms/a/algorithm.toml'), '# hand edited\n');
    write(root, 'algorithms/a/notes.txt', 'stray');
    mkdirSync(join(root, 'algorithms/a/benches'));
    write(root, 'algorithms/a/benches/readme.md', 'no bench');
    folder(root, 'b', { tests: false, manifest: false });
    const ctx = algo.loadContext(root);
    const a = algo.checkOne(ctx, 'a');
    expect(a.conform).toBe(false);
    expect(a.errors).toEqual([
      'algorithms/a/algorithm.toml: stale; run just algo sync a',
      'algorithms/a/notes.txt: not a part of the layout (catalogue/schema/algorithm.yaml)',
      'algorithms/a/benches: holds no *.bench.ts',
    ]);
    const b = algo.checkOne(ctx, 'b');
    expect(b.errors).toEqual(['algorithms/b/algorithm.toml: missing; run just algo sync b']);
    expect(b.required).toEqual(['manifest', 'tests']);
  });

  it('names the files of an algorithm still outside its folder, not those of a longer id', () => {
    const root = repo({
      'catalogue/entries/q.md': ENTRY('q'), 'src/plates/q/plate.ts': PLATE('q'), 'test/q.test.ts': '', 'test/q-claims.test.ts': '',
      'catalogue/entries/q-three.md': ENTRY('q-three'), 'src/plates/q-three/plate.ts': PLATE('q-three'), 'test/q-three-claims.test.ts': '',
      'test/q-three.test.ts': '',
    });
    const ctx = algo.loadContext(root);
    const r = algo.checkOne(ctx, 'q');
    expect(r).toMatchObject({ folder: false, conform: false, required: ['readme', 'manifest', 'tests'] });
    expect(r.scattered.map((s: { path: string }) => s.path)).toEqual(['catalogue/entries/q.md', 'src/plates/q/', 'test/q.test.ts', 'test/q-claims.test.ts']);
  });

  it('refuses an id in both places, and an old derived README in a folder', () => {
    const root = repo({ 'catalogue/entries/d.md': ENTRY('d'), 'src/plates/d/plate.ts': PLATE('d'), 'test/d.test.ts': '' });
    folder(root, 'd');
    const ctx = algo.loadContext(root);
    expect(ctx.catalogueErrors).toContain('algorithms/d/README.md: catalogue/entries/d.md is the same entry; an id lives in one place');
    expect(ctx.catalogueErrors).toContain('algorithms/d/plate: src/plates/d is the same plate; one of them must go');
    const root2 = repo({ 'catalogue/entries/e.md': ENTRY('e'), 'src/plates/e/plate.ts': PLATE('e'), 'algorithms/e/README.md': '---\n# Derived by `just algorithms readme` from algorithm.rhai\nid: algoglyph.e\n---\n\n## Parameters\n' });
    const e = algo.checkOne(algo.loadContext(root2), 'e');
    expect(e.errors).toEqual(['algorithms/e/README.md: the old derived package README; run just algo migrate e']);
    const root3 = repo({ 'algorithms/f/README.md': 'no front matter' });
    expect(algo.checkOne(algo.loadContext(root3), 'f').errors).toEqual(['algorithms/f: no README.md holding its catalogue entry']);
  });

  it('keeps the ratchet: a new failing live id is refused, a fixed one makes the baseline stale, a broken folder fails', () => {
    const results = [
      { id: 'old', status: 'live', conform: false, folder: false, errors: [], required: [] },
      { id: 'new', status: 'live', conform: false, folder: true, errors: ['x'], required: [] },
      { id: 'fixed', status: 'live', conform: true, folder: true, errors: [], required: [] },
      { id: 'plan', status: 'planned', conform: false, folder: true, errors: [], required: ['manifest'] },
      { id: 'idea', status: 'planned', conform: false, folder: false, errors: [], required: [] },
    ];
    expect(algo.ratchet(results, ['old', 'fixed', 'gone'])).toEqual({
      live: 3, conform: 1, failing: ['old', 'new'], refused: ['new'], stale: ['fixed', 'gone'], broken: ['plan'],
    });
    expect(algo.ratchet(results, null).refused).toEqual(['old', 'new']);
    const t = algo.missingTally([{ folder: true, required: ['tests', 'implementation (rhai)'], optional: ['lean'] }, { folder: false, required: ['readme'], optional: [] }],
      { parts: { readme: {}, tests: {}, lean: {} } });
    expect(t).toEqual(Object.fromEntries([['readme', 0], ['tests', 1], ['lean', 1]]));
  });

  it('requires an implementation in a live folder, and only its README and manifest of a planned one', () => {
    const root = repo();
    write(root, 'algorithms/p/README.md', ENTRY('p', 'planned'));
    write(root, 'algorithms/l/README.md', ENTRY('l', 'live', 'graph'));
    write(root, 'algorithms/l/tests/l.test.ts', '');
    algo.syncManifest(algo.loadContext(root), 'p');
    const ctx = algo.loadContext(root);
    expect(algo.checkOne(ctx, 'p')).toMatchObject({ conform: true, required: [] });
    expect(() => algo.syncManifest(ctx, 'nothing')).toThrow(/no README.md holding its catalogue entry/);
    expect(algo.syncManifest(ctx, 'p')).toBe(false);
    algo.syncManifest(ctx, 'l');
    expect(algo.checkOne(algo.loadContext(root), 'l').required).toEqual(['implementation (rhai, plate, rust)']);
  });

  it('refuses a manifest the schema refuses, before it writes one', () => {
    const root = repo();
    write(root, 'algorithms/s/README.md', ENTRY('s').replace('title: Entry s', 'title: S'));
    expect(() => algo.syncManifest(algo.loadContext(root), 's')).toThrow(/title: at least 2 characters/);
    expect(algo.manifestErrors(algo.loadContext(root), { schema: 'x' }).join('\n')).toMatch(/schema: "x" is not one of/);
  });
});

// ---- the README: entry and region -----------------------------------------------------------

describe('the entry README and its derived region', () => {
  it('knows an entry from an old derived README, and leaves the region out of the prose', () => {
    expect(isEntryReadme('---\nid: x\n---\n')).toBe(true);
    expect(isEntryReadme('---\n# Derived by `just algorithms readme`\n---\n')).toBe(false);
    expect(isEntryReadme('# no front matter')).toBe(false);
    const body = `Summary.\n\n${REGION_BEGIN}\n\n## Parameters\n\n${REGION_END}\nAfter.`;
    expect(withoutRegion(body)).toBe('Summary.\n\n\nAfter.');
    expect(withoutRegion(`A${REGION_BEGIN}open`)).toBe('A');
    expect(withoutRegion('plain')).toBe('plain');
  });

  it('renders in the IDE without its markers, and still shows other raw HTML as text', () => {
    const md = readFileSync('algorithms/quicksort/README.md', 'utf8');
    const { html } = renderMarkdown(md, { path: 'algorithms/quicksort/README.md' });
    expect(html).not.toContain('algorithms readme: begin');
    expect(html).toContain('Parameters');
    expect(renderMarkdown('<b>x</b>\n', { path: 'a.md' }).html).toContain('&lt;b&gt;');
  });

  it('writes the region the Rust generator writes, in place and idempotently', () => {
    const once = algo.withRegion('---\nid: x\n---\n\nSummary.\n\n', '## Parameters\n\nrow\n');
    expect(once).toBe(`---\nid: x\n---\n\nSummary.\n\n${REGION_BEGIN}\n\n## Parameters\n\nrow\n\n${REGION_END}\n`);
    expect(algo.withRegion(once, '## Parameters\n\nrow\n')).toBe(once);
    expect(algo.withRegion(`${once}tail\n`, 'new')).toBe(`---\nid: x\n---\n\nSummary.\n\n${REGION_BEGIN}\n\nnew\n\n${REGION_END}\ntail\n`);
    expect(algo.withRegion(`A\n${REGION_BEGIN}\nlost`, 'r')).toBe(`A\n${REGION_BEGIN}\n\nr\n\n${REGION_END}\n`);
  });
});

// ---- scaffold and migration -----------------------------------------------------------------

describe('scaffold', () => {
  it('writes a planned entry and its manifest, and refuses a taken id, a bad id or shelf, and missing options', () => {
    const root = repo({ 'catalogue/entries/taken.md': ENTRY('taken', 'planned', 'graph') });
    expect(algo.scaffold(root, 'fresh', { title: 'Fresh', taxonomy: 'w/s', engine: 'graph' }))
      .toEqual(['algorithms/fresh/README.md', 'algorithms/fresh/algorithm.toml']);
    expect(algo.checkOne(algo.loadContext(root), 'fresh')).toMatchObject({ status: 'planned', conform: true });
    expect(folderEntries(root).map((e: { id: string }) => e.id)).toEqual(['fresh']);
    expect(() => algo.scaffold(root, 'taken', { title: 'T', taxonomy: 'w/s', engine: 'graph' })).toThrow(/taken exists/);
    expect(() => algo.scaffold(root, 'Bad Id', { title: 'T', taxonomy: 'w/s', engine: 'graph' })).toThrow(/not an id/);
    expect(() => algo.scaffold(root, 'x', { title: 'T', taxonomy: 'w', engine: 'graph' })).toThrow(/not a shelf/);
    expect(() => algo.scaffold(root, 'x', { title: 'T' })).toThrow(/usage: new/);
  });
});

describe('migrate', () => {
  const files = {
    'catalogue/entries/m.md': ENTRY('m'),
    'src/plates/m/plate.ts': "import { helper } from '../_shared/help';\nimport { local } from './local';\nimport shader from './s.glsl?raw';\nexport default { id: 'm', mode: '2d', helper, local, shader };\n",
    'src/plates/m/local.ts': 'export const local = 2;\n',
    'src/plates/m/s.glsl': 'void main() {}\n',
    'test/support/oracle.ts': 'export const oracle = 3;\n',
    'test/m.test.ts': "import plate from '../src/plates/m/plate';\nimport { oracle } from './support/oracle';\nimport { it } from 'vitest';\nit('m', () => { void plate; void oracle; void readFile('src/plates/m/local.ts'); });\nconst readFile = (p: string) => p;\n",
    // a module that stays and imports the moved files (a test importing them alone would move)
    'src/other.ts': "import { local } from './plates/m/local.ts';\nexport const lazy = () => import('./plates/m/plate');\nvoid local;\n",
    'docs/notes.md': 'See `src/plates/m/plate.ts`, `catalogue/entries/m.md` and src/plates/m, not src/plates/m-two.\n',
    'public/capabilities.json': '{"capabilities":[],"note":"src/plates/m/"}\n',
  };

  it('moves every scattered file with git mv, and rewrites imports, imports of them and written paths', () => {
    const root = repo(files);
    const r = algo.migrate(root, 'm');
    expect(r.moves).toEqual([
      { from: 'catalogue/entries/m.md', to: 'algorithms/m/README.md' },
      { from: 'src/plates/m/local.ts', to: 'algorithms/m/plate/local.ts' },
      { from: 'src/plates/m/plate.ts', to: 'algorithms/m/plate/plate.ts' },
      { from: 'src/plates/m/s.glsl', to: 'algorithms/m/plate/s.glsl' },
      { from: 'test/m.test.ts', to: 'algorithms/m/tests/m.test.ts' },
    ]);
    expect(r.wrote).toEqual(['algorithms/m/algorithm.toml']);
    expect(existsSync(join(root, 'src/plates/m'))).toBe(false);
    const read = (f: string) => readFileSync(join(root, f), 'utf8');
    expect(read('algorithms/m/plate/plate.ts')).toContain("from '../../../src/plates/_shared/help'");
    expect(read('algorithms/m/plate/plate.ts')).toContain("from './local'");
    expect(read('algorithms/m/plate/plate.ts')).toContain("from './s.glsl?raw'");
    expect(read('algorithms/m/tests/m.test.ts')).toContain("import plate from '../plate/plate'");
    expect(read('algorithms/m/tests/m.test.ts')).toContain("from '../../../test/support/oracle'");
    expect(read('algorithms/m/tests/m.test.ts')).toContain("readFile('algorithms/m/plate/local.ts')");
    expect(read('src/other.ts')).toContain("from '../algorithms/m/plate/local.ts'");
    expect(read('src/other.ts')).toContain("import('../algorithms/m/plate/plate')");
    expect(read('docs/notes.md')).toBe('See `algorithms/m/plate/plate.ts`, `algorithms/m/README.md` and algorithms/m/plate, not src/plates/m-two.\n');
    expect(read('public/capabilities.json')).toContain('src/plates/m/');
    expect(git(root, 'status', '--short')).toMatch(/R {2}src\/plates\/m\/plate\.ts -> algorithms\/m\/plate\/plate\.ts/);
    expect(algo.checkOne(algo.loadContext(root), 'm')).toMatchObject({ conform: true });
    // done once, a second run has nothing to move
    expect(algo.migrate(root, 'm')).toMatchObject({ moves: [], edits: [], wrote: [] });
  });

  it('plans without moving on a dry run, and refuses what an open branch changes', () => {
    const root = repo(files);
    const dry = algo.migrate(root, 'm', { dryRun: true });
    expect(dry.edits).toEqual(['docs/notes.md', 'src/other.ts', 'algorithms/m/plate/plate.ts', 'algorithms/m/tests/m.test.ts']);
    expect(existsSync(join(root, 'src/plates/m/plate.ts'))).toBe(true);
    git(root, 'checkout', '-qb', 'train');
    writeFileSync(join(root, 'src/other.ts'), '// changed on the train\n');
    git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'train');
    git(root, 'checkout', '-q', 'main');
    expect(() => algo.migrate(root, 'm', { guard: ['train'] })).toThrow(/an open branch changes 1 file\(s\) it would move or conflicts with its edits:\n {2}src\/other\.ts \(conflicts with train\)/);
    expect(existsSync(join(root, 'src/plates/m/plate.ts'))).toBe(true);
    expect(() => algo.migrate(root, 'nope')).toThrow(/nope is not a catalogue entry/);
  });

  it('lets a guarded migration edit a file an open branch changes elsewhere, never one it moves', () => {
    const filler = Array.from({ length: 8 }, (_, i) => `line ${i}`).join('\n');
    const root = repo({ ...files, 'docs/long.md': `See src/plates/m.\n${filler}\nend\n` });
    const commit = (msg: string) => git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', msg);
    const branch = (name: string, change: () => void) => {
      git(root, 'checkout', '-qb', name);
      change();
      commit(name);
      git(root, 'checkout', '-q', 'main');
    };
    // the branch edits the last line, the migration the first: git merges both
    branch('far', () => writeFileSync(join(root, 'docs/long.md'), `See src/plates/m.\n${filler}\nthe end\n`));
    // a file the migration would move, and a file it would edit that the branch deletes
    branch('moves', () => writeFileSync(join(root, 'src/plates/m/plate.ts'), '// changed\n'));
    branch('gone', () => git(root, 'rm', '-q', 'docs/notes.md'));
    expect(() => algo.migrate(root, 'm', { guard: ['moves'] })).toThrow(/src\/plates\/m\/plate\.ts \(changed on moves\)/);
    expect(() => algo.migrate(root, 'm', { guard: ['gone'] })).toThrow(/docs\/notes\.md \(conflicts with gone\)/);
    expect(algo.mergesCleanly(root, 'far', 'docs/nowhere.md', '')).toBe(false);
    const r = algo.migrate(root, 'm', { guard: ['far'] });
    expect(r.edits).toContain('docs/long.md');
    commit('migrate');
    git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'merge', '-q', '--no-edit', 'far');
    expect(readFileSync(join(root, 'docs/long.md'), 'utf8')).toBe(`See algorithms/m/plate.\n${filler}\nthe end\n`);
  });

  it('merges an old derived package README into the entry as its region', () => {
    const root = repo({
      'catalogue/entries/k.md': ENTRY('k', 'live', 'graph'),
      'algorithms/k/README.md': '---\n# Derived by `just algorithms readme` from algorithm.rhai\nid: algoglyph.k\n---\n\n# K\n\nSummary.\n\n## Parameters\n\n| a | b |\n',
      'algorithms/k/algorithm.rhai': '//! # K\nfn example() { #{} }\nfn run(input) { #{} }\n',
    });
    algo.migrate(root, 'k');
    const text = readFileSync(join(root, 'algorithms/k/README.md'), 'utf8');
    expect(text).toBe(`${ENTRY('k', 'live', 'graph').trimEnd()}\n\n${REGION_BEGIN}\n\n## Parameters\n\n| a | b |\n\n${REGION_END}\n`);
    expect(algo.loadContext(root).model.entries.find((e: { id: string }) => e.id === 'k').notes).toEqual(['Reading notes, so a live entry has them.']);
  });

  it('moves a test named test/plate-<id>.test.ts into tests/, and names it scattered until then', () => {
    const root = repo({
      'catalogue/entries/p.md': ENTRY('p'),
      'src/plates/p/plate.ts': "export default { id: 'p', mode: '2d' };\n",
      'test/plate-p.test.ts': "import plate from '../src/plates/p/plate';\nimport { it } from 'vitest';\nit('p', () => { void plate; });\n",
      'test/plate-p-two.test.ts': "import { it } from 'vitest';\nit('not p', () => {});\n",
    });
    expect(algo.checkOne(algo.loadContext(root), 'p').scattered).toContainEqual({ part: 'tests', path: 'test/plate-p.test.ts' });
    const r = algo.migrate(root, 'p');
    expect(r.moves).toContainEqual({ from: 'test/plate-p.test.ts', to: 'algorithms/p/tests/plate-p.test.ts' });
    expect(r.moves.map((m: { from: string }) => m.from)).not.toContain('test/plate-p-two.test.ts');
    expect(readFileSync(join(root, 'algorithms/p/tests/plate-p.test.ts'), 'utf8')).toContain("import plate from '../plate/plate'");
    expect(algo.checkOne(algo.loadContext(root), 'p')).toMatchObject({ conform: true, scattered: [] });
  });

  it('moves a test owned by its imports, never a shared one, and keeps a deeper one\'s directory in its name', () => {
    const plate = "export default { id: 'o', mode: '2d' };\n";
    const root = repo({
      'catalogue/entries/o.md': ENTRY('o'),
      'catalogue/entries/q.md': ENTRY('q'),
      'catalogue/entries/k.md': ENTRY('k', 'live', 'array'),
      'src/plates/o/plate.ts': plate,
      'src/plates/o/sim.ts': 'export const sim = 1;\n',
      'src/plates/q/plate.ts': plate.replace("'o'", "'q'"),
      'src/kernels/array/k.ts': 'export const kernel = 1;\n',
      'src/core/pace.ts': 'export const pace = 1;\n',
      // owned: imports o's plate directory and nothing of another algorithm
      'test/sim.test.ts': "import { sim } from '../src/plates/o/sim';\nimport { pace } from '../src/core/pace';\nimport { it } from 'vitest';\nit('o', () => { void sim; void pace; void 'o'; });\n",
      'test/hot-loops/o.test.ts': "import { sim } from '../../src/plates/o/sim';\nimport { it } from 'vitest';\nit('o', () => { void sim; });\n",
      'test/o.test.ts': "import { it } from 'vitest';\nit('o', () => {});\n",
      'test/hot-loops/o-deep.test.ts': "import { sim } from '../../src/plates/o/sim';\nimport { it } from 'vitest';\nit('o', () => { void sim; });\n",
      // shared: o's plate beside q's plate, beside another's kernel or beside another's id; a fixture
      'test/both.test.ts': "import o from '../src/plates/o/plate';\nimport q from '../src/plates/q/plate';\nvoid o; void q;\n",
      'test/kern.test.ts': "import o from '../src/plates/o/plate';\nimport { kernel } from '../src/kernels/array/k';\nvoid o; void kernel;\n",
      'test/shelf.test.ts': "import o from '../src/plates/o/plate';\nconst IDS = ['o', 'q'];\nvoid o; void IDS;\n",
      'test/fixtures/o/x.test.ts': "import o from '../../../src/plates/o/plate';\nvoid o;\n",
      // a test of shared code alone belongs to no algorithm
      'test/pace.test.ts': "import { pace } from '../src/core/pace';\nvoid pace;\n",
    });
    const r = algo.migrate(root, 'o');
    const tests = r.moves.filter((m: { to: string }) => m.to.includes('/tests/'));
    expect(tests).toEqual([
      { from: 'test/o.test.ts', to: 'algorithms/o/tests/o.test.ts' },
      { from: 'test/sim.test.ts', to: 'algorithms/o/tests/sim.test.ts' },
      { from: 'test/hot-loops/o-deep.test.ts', to: 'algorithms/o/tests/o-deep.test.ts' },
      { from: 'test/hot-loops/o.test.ts', to: 'algorithms/o/tests/hot-loops-o.test.ts' },
    ]);
    const read = (f: string) => readFileSync(join(root, f), 'utf8');
    expect(read('algorithms/o/tests/hot-loops-o.test.ts')).toContain("from '../plate/sim'");
    expect(read('algorithms/o/tests/sim.test.ts')).toContain("from '../../../src/core/pace'");
    for (const f of ['test/both.test.ts', 'test/kern.test.ts', 'test/shelf.test.ts', 'test/fixtures/o/x.test.ts', 'test/pace.test.ts']) expect(existsSync(join(root, f)), f).toBe(true);
    expect(read('test/kern.test.ts')).toContain("from '../algorithms/o/plate/plate'");
    expect(algo.checkOne(algo.loadContext(root), 'o')).toMatchObject({ conform: true, scattered: [] });
    // q's plate is still where it was: its only test is the shared one, so it has none to move
    expect(algo.checkOne(algo.loadContext(root), 'q').scattered).toEqual([
      { part: 'readme', path: 'catalogue/entries/q.md' }, { part: 'plate', path: 'src/plates/q/' }]);
  });

  it('rebases every path a moved test resolves against its place, as it rebases imports', () => {
    const plan = { moves: [{ from: 'test/a.test.ts', to: 'algorithms/a/tests/a.test.ts' }], prefixes: [{ from: 'src/plates/a/', to: 'algorithms/a/plate/' }] };
    const before = [
      "vi.mock('../src/core/pace');",
      "vi.doMock('../src/plates/a/search', () => ({}));",
      "vi.doUnmock('../src/core/pace'); vi.unmock(\"../src/core/pace\");",
      "const real = await vi.importActual<typeof import('../src/plates/a/search')>('../src/plates/a/search');",
      "const fake = await vi.importMock('./support/oracle');",
      "const url = new URL('../src/plates/a/data.json', import.meta.url);",
      "const shot = new URL( './fixtures/a.png' , import.meta.url );",
      "const base = new URL('./x', 'https://example.org/');",
      "const cjs = require('../scripts/lib/x.cjs'); require.resolve('./support/oracle');",
      "const glob = import.meta.glob('../src/plates/a/*.ts');",
      "vi.mock('vitest'); const text = 'see ../src/core/pace';",
    ].join('\n');
    expect(algo.rewriteSpecifiers(plan, 'test/a.test.ts', 'algorithms/a/tests/a.test.ts', before)).toBe([
      "vi.mock('../../../src/core/pace');",
      "vi.doMock('../plate/search', () => ({}));",
      "vi.doUnmock('../../../src/core/pace'); vi.unmock(\"../../../src/core/pace\");",
      "const real = await vi.importActual<typeof import('../plate/search')>('../plate/search');",
      "const fake = await vi.importMock('../../../test/support/oracle');",
      "const url = new URL('../plate/data.json', import.meta.url);",
      "const shot = new URL( '../../../test/fixtures/a.png' , import.meta.url );",
      "const base = new URL('./x', 'https://example.org/');",
      "const cjs = require('../../../scripts/lib/x.cjs'); require.resolve('../../../test/support/oracle');",
      "const glob = import.meta.glob('../plate/*.ts');",
      "vi.mock('vitest'); const text = 'see ../src/core/pace';",
    ].join('\n'));
    // a file that stays keeps a path to a file that stays, and follows one that moves
    expect(algo.rewriteSpecifiers(plan, 'test/b.test.ts', 'test/b.test.ts', "vi.doMock('../src/core/pace');\nvi.doMock('../src/plates/a/search');\n"))
      .toBe("vi.doMock('../src/core/pace');\nvi.doMock('../algorithms/a/plate/search');\n");
  });

  it('migrates a test whose vi.doMock and new URL paths name its old place, and they still resolve', () => {
    const root = repo({
      'catalogue/entries/d.md': ENTRY('d'),
      'src/plates/d/plate.ts': "export default { id: 'd', mode: '2d' };\n",
      'src/plates/d/search.ts': 'export const search = 1;\n',
      'src/core/pace.ts': 'export const pace = 1;\n',
      'test/d.test.ts': "import { it, vi } from 'vitest';\nvi.doMock('../src/plates/d/search', () => ({ search: 2 }));\nvi.doMock('../src/core/pace');\nconst at = new URL('../src/core/pace.ts', import.meta.url);\nit('d', () => { void at; });\n",
    });
    algo.migrate(root, 'd');
    const to = 'algorithms/d/tests/d.test.ts';
    const text = readFileSync(join(root, to), 'utf8');
    expect(text).toContain("vi.doMock('../plate/search', () => ({ search: 2 }));");
    expect(text).toContain("vi.doMock('../../../src/core/pace');");
    expect(text).toContain("new URL('../../../src/core/pace.ts', import.meta.url)");
    // every rebased path names a file that exists, seen from the test's new place
    for (const [, spec] of text.matchAll(/(?:doMock\(|URL\()'([^']+)'/g)) {
      const target = join(root, dirname(to), spec);
      expect(existsSync(target) || existsSync(`${target}.ts`), spec).toBe(true);
    }
  });

  it('rewrites only relative specifiers and repository paths, through the plan', () => {
    const plan = { moves: [{ from: 'test/a.test.ts', to: 'algorithms/a/tests/a.test.ts' }], prefixes: [{ from: 'src/plates/a/', to: 'algorithms/a/plate/' }] };
    expect(algo.rewriteSpecifiers(plan, 'x/y.ts', 'x/y.ts', "import a from 'pkg';\nexport * from './z';\nvi.mock('../src/plates/a/');\n"))
      .toBe("import a from 'pkg';\nexport * from './z';\nvi.mock('../algorithms/a/plate/');\n");
    expect(algo.rewriteSpecifiers(plan, 'src/m.ts', 'src/m.ts', "import t from '../test/a.test';")).toBe("import t from '../algorithms/a/tests/a.test';");
    expect(algo.rewritePaths(plan, 'test/a.test.ts and src/plates/a/b.ts and src/plates/ab')).toBe('algorithms/a/tests/a.test.ts and algorithms/a/plate/b.ts and src/plates/ab');
    // relative and GitHub paths are rewritten; the same path under another directory (a frozen
    // fixture) is not
    const blob = 'https://github.com/o/r/blob/main';
    expect(algo.rewritePaths(plan, `'../../src/plates/a/b' ${blob}/test/a.test.ts 'fixtures/old/src/plates/a/b' fixtures/test/a.test.ts`))
      .toBe(`'../../algorithms/a/plate/b' ${blob}/algorithms/a/tests/a.test.ts 'fixtures/old/src/plates/a/b' fixtures/test/a.test.ts`);
  });
});

// ---- the command line: exit codes and the negative controls ---------------------------------

describe('just algo (scripts/algo.mjs)', () => {
  it('passes a repository whose live algorithms conform, and refuses a planted non-conforming one', () => {
    const root = repo();
    folder(root, 'good');
    write(root, 'docs/ALGORITHM-SCHEMA.md', algo.schemaDoc(root));
    expect(cli(root, 'baseline').status).toBe(1);
    expect(cli(root, 'baseline', '--seed').stdout).toMatch(/0 id\(s\) \(seeded\)/);
    expect(cli(root, 'baseline', '--seed').status).toBe(1);
    const ok = cli(root, 'check', '--verbose');
    // one folder, one live algorithm, it conforms, none fails, the baseline is empty
    expect(ok.stdout).toMatch(new RegExp(`${1} folder\\(s\\); ${1} live algorithm\\(s\\): ${1} conform, ${0} do not, ${0} in the baseline`));
    expect(ok.status).toBe(0);
    // the negative control: a new live algorithm planted outside a conforming folder
    write(root, 'algorithms/planted/README.md', ENTRY('planted'));
    write(root, 'algorithms/planted/plate/plate.ts', "export default { id: 'planted', mode: '2d' };\n");
    const no = cli(root, 'check');
    expect(no.status).toBe(1);
    expect(no.stderr).toMatch(/refused: planted is live and not in a conforming folder/);
    expect(no.stderr).toMatch(/algorithm\.toml: missing; run just algo sync planted/);
    expect(cli(root, 'check', 'planted').status).toBe(1);
    expect(JSON.parse(cli(root, 'check', 'good', '--json').stdout)).toMatchObject({ id: 'good', conform: true });
    expect(cli(root, 'check', 'ghost').status).toBe(2);
    expect(JSON.parse(cli(root, 'check', '--json').stdout)).toMatchObject({ folders: 2, refused: ['planted'] });
  });

  it('syncs, scaffolds, migrates, shrinks the baseline and keeps the schema docs current', () => {
    const root = repo({ 'catalogue/entries/m.md': ENTRY('m'), 'src/plates/m/plate.ts': PLATE('m'), 'test/m.test.ts': '' });
    expect(cli(root, 'schema-doc', '--check').status).toBe(1);
    expect(cli(root, 'schema-doc').stdout).toMatch(/wrote docs\/ALGORITHM-SCHEMA\.md/);
    expect(cli(root, 'schema-doc', '--check').status).toBe(0);
    rmSync(join(root, 'docs/ALGORITHM-SCHEMA.md'));
    expect(cli(root, 'check').stderr).toMatch(/ALGORITHM-SCHEMA\.md is stale/);
    expect(cli(root, 'sync').stdout).toMatch(/wrote docs\/ALGORITHM-SCHEMA\.md/);
    expect(cli(root, 'baseline', '--seed').stdout).toMatch(/1 id\(s\)/);
    const dry = cli(root, 'migrate', 'm', '--dry-run');
    expect(dry.stdout).toMatch(/would move src\/plates\/m\/plate\.ts -> algorithms\/m\/plate\/plate\.ts/);
    const run = cli(root, 'migrate', 'm');
    expect(run.stdout).toMatch(/m: 3 file\(s\) moved/);
    expect(run.stdout).toMatch(/wrote algorithms\/m\/algorithm\.toml/);
    expect(cli(root, 'check').stderr).toMatch(/the baseline is stale: m conform/);
    expect(cli(root, 'baseline').stdout).toMatch(/0 id\(s\), 1 removed/);
    expect(cli(root, 'check').status).toBe(0);
    writeFileSync(join(root, 'algorithms/m/algorithm.toml'), '');
    expect(cli(root, 'sync', 'm').stdout).toMatch(/1 manifest\(s\), 1 written/);
    expect(cli(root, 'new', 'n2', '--title', 'N two', '--taxonomy', 'w/s', '--engine', 'graph').stdout).toMatch(/wrote algorithms\/n2\/README\.md/);
    expect(cli(root, 'new').status).toBe(2);
    expect(cli(root, 'new', 'n2', '--title', 'N', '--taxonomy', 'w/s', '--engine', 'graph').stderr).toMatch(/n2 exists/);
    expect(cli(root, 'migrate').status).toBe(2);
    expect(cli(root, 'migrate', 'ghost').stderr).toMatch(/ghost is not a catalogue entry/);
    expect(cli(root, 'bench', 'm').status).toBe(2);
    expect(cli(root, 'frobnicate').stderr).toMatch(/unknown verb frobnicate/);
  });

  it('reports a catalogue error and a missing baseline as refusals, and refuses a guarded migration with exit 1', () => {
    const root = repo({ 'catalogue/entries/m.md': ENTRY('m'), 'src/plates/m/plate.ts': PLATE('m'), 'test/m.test.ts': '', 'catalogue/entries/bad.md': 'no front matter' });
    const r = cli(root, 'check');
    expect(r.status).toBe(1);
    expect(r.stderr).toMatch(/the catalogue has \d+ error/);
    expect(r.stderr).toMatch(/no config\/algorithm-folders-baseline\.txt/);
    git(root, 'branch', 'train');
    git(root, 'checkout', '-q', 'train');
    writeFileSync(join(root, 'test/m.test.ts'), '// changed\n');
    git(root, '-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qam', 'train');
    git(root, 'checkout', '-q', 'main');
    expect(cli(root, 'migrate', 'm', '--guard', 'train').status).toBe(1);
  });

  it('runs a folder\'s benchmarks, which measure and report', () => {
    const r = spawnSync(process.execPath, ['scripts/algo.mjs', 'bench', 'euclid-gcd'], { encoding: 'utf8' });
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/bench euclid-gcd reference: median [\d.]+ ms, min [\d.]+ ms over 20 runs/);
  });
});

// ---- the flow blocks ------------------------------------------------------------------------

describe('flow blocks from the manifests', () => {
  const m: Manifest = parseToml(stringifyToml({
    id: 'sorter', title: 'Sorter', status: 'live',
    flow: { block: true, inputs: [{ id: 'keys', label: 'Keys', kind: 'series', unit: '1', index: '1', required: false }],
      outputs: [{ id: 'readouts', label: 'Readouts', kind: 'record', fields: ['comparisons', 'n'] },
        { id: 'sorted', label: 'Sorted', kind: 'series', unit: '1', index: '1' }, { id: 'none', label: 'None', kind: 'series' }, { id: 't', label: 'T', kind: 'table' }],
      params: [{ key: 'n', label: 'N', kind: 'range', min: 1, max: 9, step: 1, value: 3 }, { key: 'm', label: 'M', kind: 'select', options: ['a'], value: 'a' },
        { key: 't', label: 'T', kind: 'toggle', value: true }] },
    capability: { id: 'algoglyph.sorter', tool: 'algoglyph_sorter', params: [{ path: 'keys', default: [3, 1, 2] }, { path: 'grid.w', default: 1 }] },
  })) as unknown as Manifest;

  it('builds the request from the reference value, the parameters and a connected series', () => {
    expect(request(m, { n: 4 }, {})).toEqual({ keys: [3, 1, 2], n: 4 });
    const series = { kind: 'series' as const, values: Float64Array.from([9, 8]), unit: '1', index: { unit: '1', start: 0, step: 1 }, label: 's' };
    expect(request(m, {}, { keys: series })).toEqual({ keys: [9, 8] });
  });

  it('maps a result to its ports, and a node to the manifest\'s ports and parameters', () => {
    const o = outputs(m, { comparisons: 3, n: 'x', sorted: [1, 2, 3] });
    expect(o.readouts).toEqual({ kind: 'record', rows: [{ label: 'comparisons', value: 3, unit: '1' }] });
    expect(o.sorted).toMatchObject({ kind: 'series', label: 'Sorter: Sorted' });
    expect(o.none).toBeUndefined();
    const node = packageNode(m, async () => ({}))!;
    expect(node).toMatchObject({ type: 'algo-sorter', category: 'processor', entry: 'sorter' });
    expect(node.inputs.map((p) => p.type)).toEqual([{ kind: 'series', unit: '1', index: '1' }]);
    expect(node.outputs.map((p) => p.type.kind)).toEqual(['record', 'series', 'series', 'table']);
    expect(node.params.map((p) => p.kind)).toEqual(['range', 'select', 'toggle']);
    expect(packageNode({ ...m, flow: { block: false } }, async () => ({}))).toBeNull();
    const points = packageNode({ ...m, flow: { ...m.flow, inputs: [], outputs: [{ id: 'p', label: 'P', kind: 'points' }, { id: 'r', label: 'R', kind: 'record' }] } }, async () => ({}))!;
    expect(points.category).toBe('provider');
    expect(points.outputs.map((p) => p.type)).toEqual([{ kind: 'points', x: '1', y: '1' }, { kind: 'record' }]);
  });

  it('derives one block per migrated Rhai folder that the flow can carry, and runs it in the real lab', async () => {
    const ms = manifests();
    expect(ms.length).toBe(filesUnder('algorithms').filter((f: string) => f.endsWith('/algorithm.toml')).length);
    const blocks = packageNodes(ms, async () => ({}));
    expect(blocks.map((b) => b.type)).toContain('algo-quicksort');
    expect(library().some((d) => d.type === 'algo-quicksort')).toBe(true);
    const lab = testClient();
    const invoke = async (id: string, input: Record<string, unknown>) => {
      const env = await lab.ask({ op: 'invoke', id, input });
      if (!env.ok) throw new Error(env.error.message);
      return (env.result as { output: Record<string, unknown> }).output;
    };
    const qs = packageNode(ms.find((x) => x.id === 'quicksort')!, invoke)!;
    const keys = [5, 3, 9, 1, 7, 2, 8];
    const series = { kind: 'series' as const, values: Float64Array.from(keys), unit: '1', index: { unit: '1', start: 0, step: 1 }, label: 'k' };
    const out = await qs.run({ nodeId: 'q', params: {}, state: undefined, inputs: { keys: series }, seed: 1, signal: new AbortController().signal });
    // the oracle: the platform's own sort, not the package
    expect(Array.from((out.sorted as { values: Float64Array }).values)).toEqual([...keys].sort((a, b) => a - b));
    expect((out.readouts as { rows: { label: string }[] }).rows.map((r) => r.label)).toContain('comparisons');
    const refused = packageNode(ms.find((x) => x.id === 'quicksort')!, invoke)!;
    const bad = { ...series, values: Float64Array.from([0.5]) };
    await expect(refused.run({ nodeId: 'q', params: {}, state: undefined, inputs: { keys: bad }, seed: 1, signal: new AbortController().signal })).rejects.toThrow();
  });

  it('cannot run a block where there is no worker, and says so', async () => {
    const { labInvoke } = await import('../src/flow/packages');
    await expect(labInvoke('algoglyph.quicksort', {}, new AbortController().signal)).rejects.toThrow(/runs in the page's lab worker/);
  });
});

// ---- this repository ------------------------------------------------------------------------

describe('this repository', () => {
  it('passes its own gate: no new non-conforming live algorithm, a current baseline and schema docs', () => {
    const r = spawnSync(process.execPath, ['scripts/algo.mjs', 'check'], { encoding: 'utf8' });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    expect(r.stdout).toMatch(/live algorithm\(s\): \d+ conform/);
  });
});
