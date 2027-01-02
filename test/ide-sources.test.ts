// The sources of every plate (src/ide/sources.ts, scripts/lib/vite-sources.mjs, ADR 0019): which
// files make a plate and what each one is, on a fixture tree whose answer is known, and on the
// repository itself, where every live plate must have a record whose files exist.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import {
  buildManifest, declaredGenerator, langOf, plateFile, plateSources, rustClosure, rustUses, toolName, toolsByEntry,
  tsClosure, tsImports, wasmPrefixes, type Tree,
} from '../src/ide/sources';
import { watListing } from '../src/ide/wasm-abi';
import { codeDocsFacts, codeDocsModule, names, repoTree, sources, sourcesBuild, trackedFiles } from '../scripts/lib/vite-sources.mjs';

const FILES: Record<string, string> = {
  'catalogue/entries/foo.md': '---\nid: foo\n---\nFoo.',
  'catalogue/entries/bar.md': '---\nid: bar\n---\nBar.',
  'catalogue/entries/baz.md': '---\nid: baz\n---\nBaz.',
  'catalogue/entries/qux.md': '---\nid: qux\n---\nQux.',
  'src/plates/foo/plate.ts': "import { x } from '../../core/plate';\nimport type { Y } from './helper.js';\nconst z = () => import('../_shared/kit/draw');\nimport init from '../../wasm/algoglyph_kernels.wasm?init';\n",
  'src/plates/foo/helper.ts': "export const r = respond('path', '{}'); export const n = 'ag_fluid_new';\n",
  'src/plates/foo/helper.test.ts': 'not a source',
  'src/plates/_shared/kit/draw.ts': "export * from './index';\n",
  'src/plates/_shared/kit/index.ts': 'export const k = 1;\n',
  'src/core/plate.ts': '// the plate contract\nexport const x = 1;\n',
  'src/kernels/array/bar.ts': "import { p } from './_partition';\n",
  'src/kernels/array/_partition.ts': 'export const p = 1;\n',
  'src/engines/array/index.ts': "import { t } from './trace';\n",
  'src/engines/array/trace.ts': '// Derived by `just trace` from trace.yaml: do not edit.\nexport const t = 1;\n',
  'src/kernels/sorting-wasm/index.ts': "export const f = 'ag_sort_run';\n",
  'algorithms/foo/algorithm.rhai': 'fn run(i) { i }\n',
  'algorithms/foo/README.md': '---\n# Derived by `just algorithms readme` from algorithm.rhai: edit the script, never this file.\n---\n# Foo\n',
  'algorithms/foo/i18n/en.md': '---\nlocale: en\n---\n## motivation\n\nWhy.\n',
  'algorithms/foo/i18n/cs.md': '---\nlocale: cs\n---\n## motivation\n\nProč.\n',
  'algorithms/foo/i18n/README.cs.md': '---\n# Derived by `node scripts/i18n.mjs --write` from algorithms/foo\n---\n# Foo\n',
  'algorithms/foo/i18n/README.en.md': '---\n# Derived by `node scripts/i18n.mjs --write` from algorithms/foo\n---\n# Foo\n',
  'algorithms/foo/i18n/notes.txt': 'not a document',
  'proofs/qux/Main.lean': 'theorem t : True := trivial\n',
  'crates/algoglyph-kernels/src/lib.rs': 'pub mod pathfinding;\n',
  'crates/algoglyph-kernels/src/contract.rs': 'pub struct Buffers;\n',
  'crates/algoglyph-kernels/src/pathfinding/mod.rs': 'pub mod abi;\nmod tests;\nmod search;\npub fn respond_bytes() {}\n',
  'crates/algoglyph-kernels/src/pathfinding/search.rs': 'pub fn s() {}\n',
  'crates/algoglyph-kernels/src/pathfinding/tests.rs': 'fn t() {}\n',
  'crates/algoglyph-kernels/src/pathfinding/abi.rs': 'use super::{respond_bytes, search};\nuse crate::contract::Buffers;\n#[no_mangle]\npub extern "C" fn ag_path_run(len: usize) -> usize { len }\n',
  'crates/algoglyph-kernels/src/fluids.rs': 'pub struct Fluid;\n',
  'crates/algoglyph-kernels/src/wasm.rs': 'use crate::fluids::{Fluid};\npub extern "C" fn ag_fluid_new(n: usize) {}\n',
  'crates/algoglyph-kernels/src/sorting/abi.rs': 'use super::kit;\npub extern "C" fn ag_sort_run() {}\n',
  'crates/algoglyph-kernels/src/sorting/kit.rs': 'pub fn k() {}\n',
  'crates/algoglyph-kernels/src/sorting/algorithms/baz_sort.rs': 'pub fn baz() {}\n',
  'crates/algoglyph-kernels/src/maze/capability.rs': 'pub fn c() {}\n',
  'crates/algoglyph-lab/src/lib.rs': 'use algoglyph_runtime::{cell, Registry};\npub extern "C" fn ag_lab_run(len: usize) -> usize { len }\n',
  'crates/algoglyph-runtime/src/cell.rs': 'use crate::script;\nuse algoglyph_kernels::maze::capability;\n',
  'crates/algoglyph-runtime/src/script.rs': 'pub fn s() {}\n',
};

const tree: Tree = {
  read: (p) => FILES[p] ?? null,
  list: (dir) => Object.keys(FILES).filter((f) => dir === '.' || f.startsWith(`${dir}/`)),
};
const sha = (t: string) => createHash('sha256').update(t).digest('hex');

const entries = [
  { id: 'foo', title: 'Foo', status: 'live', engine: 'custom' },
  { id: 'bar', title: 'Bar', status: 'live', engine: 'array', capability: 'algoglyph.extra.bar' },
  { id: 'baz', title: 'Baz', status: 'live', engine: 'array' },
  { id: 'qux', title: 'Qux', status: 'live', engine: 'custom' },
  { id: 'later', title: 'Later', status: 'planned', engine: 'array' },
];
const capabilities = [
  { id: 'algoglyph.foo', catalogue: [], cell: { origin: { kind: 'rhai', entry: 'foo', path: 'algorithms/foo/algorithm.rhai' } } },
  { id: 'algoglyph.graph.bar', catalogue: ['bar'] },
  { id: 'algoglyph.other.bar' },
  { id: 'algoglyph.extra.bar' },
  { id: 'algoglyph.x.y', catalogue: ['baz', 'nobody'] },
];
const wasm = {
  'algoglyph_kernels.wasm': [
    { name: 'ag_path_run', params: ['i32'], results: ['i32'] },
    { name: 'ag_fluid_new', params: ['i32'], results: [] },
    { name: 'ag_sort_run', params: [], results: [] },
  ],
  'algoglyph_lab.wasm': [{ name: 'ag_lab_run', params: ['i32'], results: ['i32'] }],
};
const input = {
  revision: 'r1', entries, sidecar: { baz: { adapter: 'sorting-wasm', kernel: 'baz-sort' } }, capabilities,
  tools: new Set(['algoglyph_foo', 'algoglyph_graph_bar', 'algoglyph_extra_bar']), wasm, tree, sha256: sha, listing: watListing,
};

describe('the sources of a plate, on a fixture tree', () => {
  const { manifest, written } = buildManifest(input);

  it('records every live plate and no planned one', () => {
    expect(Object.keys(manifest.plates).sort()).toEqual(['bar', 'baz', 'foo', 'qux']);
    expect(manifest.schema).toBe('algoglyph.sources/v1');
    expect(manifest.revision).toBe('r1');
  });

  it('finds a bespoke plate\'s own files, what they import, its Rhai package, its README and its wasm', () => {
    const foo = manifest.plates.foo;
    expect(foo.docs).toBe('algorithms/foo/README.md');
    expect(foo.rhai).toBe('algorithms/foo/algorithm.rhai');
    expect(foo.files).toEqual(expect.arrayContaining([
      'src/plates/foo/plate.ts', 'src/plates/foo/helper.ts', 'src/core/plate.ts', 'src/plates/_shared/kit/draw.ts',
      'src/plates/_shared/kit/index.ts', 'crates/algoglyph-kernels/src/pathfinding/abi.rs',
      'crates/algoglyph-kernels/src/pathfinding/mod.rs', 'crates/algoglyph-kernels/src/pathfinding/search.rs',
      'crates/algoglyph-kernels/src/contract.rs', 'crates/algoglyph-kernels/src/wasm.rs', 'crates/algoglyph-kernels/src/fluids.rs',
      'crates/algoglyph-lab/src/lib.rs', 'crates/algoglyph-runtime/src/cell.rs', 'crates/algoglyph-runtime/src/script.rs',
      'sources/wasm/algoglyph_kernels.path.wat', 'sources/wasm/algoglyph_kernels.fluid.wat', 'sources/wasm/algoglyph_lab.lab.wat',
      'mcp/tools/algoglyph_foo.json',
    ]));
    expect(foo.files).not.toContain('src/plates/foo/helper.test.ts');
    expect(foo.files).not.toContain('crates/algoglyph-kernels/src/pathfinding/tests.rs');
    // another crate is entered from a start only: the runtime, not what the runtime uses
    expect(foo.files).not.toContain('crates/algoglyph-kernels/src/maze/capability.rs');
    expect(foo.files[0]).toBe('algorithms/foo/README.md');
    expect(foo.tools).toEqual([{ name: 'algoglyph_foo', why: expect.stringContaining('meta()') }]);
  });

  it('lists a package\'s bilingual documents: each language\'s derived page and its authored text', () => {
    const foo = manifest.plates.foo;
    const f = manifest.files;
    expect(foo.files.slice(1, 5)).toEqual(['algorithms/foo/i18n/README.cs.md', 'algorithms/foo/i18n/README.en.md', 'algorithms/foo/i18n/cs.md', 'algorithms/foo/i18n/en.md']);
    // the folder is the algorithm's unit (ADR 0021): its other files are listed too, but only the
    // locale documents are named as the documentation
    expect(f['algorithms/foo/i18n/notes.txt']?.why ?? '').not.toContain('documentation');
    expect(f['algorithms/foo/i18n/README.cs.md']).toMatchObject({ provenance: 'derived', generator: 'node scripts/i18n.mjs --write', role: 'docs', lang: 'markdown' });
    expect(f['algorithms/foo/i18n/README.cs.md'].why).toContain('cs documentation');
    expect(f['algorithms/foo/i18n/cs.md']).toMatchObject({ provenance: 'hand-written', role: 'docs' });
    expect(f['algorithms/foo/i18n/en.md'].why).toContain('en text');
    expect(manifest.plates.qux.files.some((x: string) => x.includes('/i18n/'))).toBe(false);
  });

  it('derives each file\'s provenance and role from its place and its own header', () => {
    const f = manifest.files;
    expect(f['src/plates/foo/plate.ts']).toMatchObject({ provenance: 'hand-written', role: 'plate', lang: 'typescript', url: 'sources/files/src/plates/foo/plate.ts' });
    expect(f['src/core/plate.ts']).toMatchObject({ provenance: 'generic', role: 'shared' });
    expect(f['src/engines/array/trace.ts']).toMatchObject({ provenance: 'derived', generator: 'just trace', role: 'engine' });
    expect(f['algorithms/foo/README.md']).toMatchObject({ provenance: 'derived', generator: 'just algorithms readme', role: 'docs' });
    expect(f['algorithms/foo/algorithm.rhai']).toMatchObject({ provenance: 'hand-written', role: 'rhai', lang: 'rhai' });
    expect(f['crates/algoglyph-kernels/src/pathfinding/abi.rs']).toMatchObject({ provenance: 'generic', role: 'wasm-abi' });
    expect(f['crates/algoglyph-kernels/src/sorting/algorithms/baz_sort.rs']).toMatchObject({ provenance: 'hand-written', role: 'rust' });
    expect(f['sources/wasm/algoglyph_kernels.path.wat']).toMatchObject({ provenance: 'wasm', role: 'wasm', url: 'sources/wasm/algoglyph_kernels.path.wat' });
    expect(f['mcp/tools/algoglyph_foo.json']).toMatchObject({ provenance: 'derived', role: 'mcp-tool', generator: 'scripts/lib/vite-mcp-routes.mjs' });
    expect(f['src/core/plate.ts'].sha256).toBe(sha(FILES['src/core/plate.ts']));
    expect(f['src/core/plate.ts'].bytes).toBe(FILES['src/core/plate.ts'].length);
  });

  it('plays an engine\'s kernel and a sidecar\'s compiled kernel, with their tools and the gap', () => {
    const bar = manifest.plates.bar;
    expect(bar.files).toEqual(expect.arrayContaining(['src/kernels/array/bar.ts', 'src/kernels/array/_partition.ts', 'src/engines/array/index.ts', 'src/engines/array/trace.ts']));
    expect(manifest.files['src/kernels/array/bar.ts']).toMatchObject({ role: 'kernel', provenance: 'hand-written' });
    expect(manifest.files['src/kernels/array/_partition.ts'].provenance).toBe('generic');
    expect(bar.tools.map((t) => t.name).sort()).toEqual(['algoglyph_extra_bar', 'algoglyph_graph_bar']);
    expect(bar.docs).toBe('catalogue/entries/bar.md');
    const baz = manifest.plates.baz;
    expect(baz.files).toEqual(expect.arrayContaining(['src/kernels/sorting-wasm/index.ts', 'crates/algoglyph-kernels/src/sorting/algorithms/baz_sort.rs',
      'crates/algoglyph-kernels/src/sorting/abi.rs', 'crates/algoglyph-kernels/src/sorting/kit.rs', 'sources/wasm/algoglyph_kernels.sort.wat']));
    // the registry names baz, but the build emits no tool file for it: no link to a missing file
    expect(baz.tools).toEqual([]);
    expect(manifest.files['src/engines/array/index.ts'].plates).toBe(2);
  });

  it('lists a Lean 4 file named for a plate, and none for the others', () => {
    expect(manifest.plates.qux.lean4).toBe('proofs/qux/Main.lean');
    expect(manifest.files['proofs/qux/Main.lean'].provenance).toBe('lean4');
    expect(manifest.plates.foo.lean4).toBeNull();
  });

  it('writes each wasm listing once, from the module that exports the prefix', () => {
    expect(Object.keys(written).sort()).toEqual([
      'sources/wasm/algoglyph_kernels.fluid.wat', 'sources/wasm/algoglyph_kernels.path.wat',
      'sources/wasm/algoglyph_kernels.sort.wat', 'sources/wasm/algoglyph_lab.lab.wat',
    ]);
    expect(written['sources/wasm/algoglyph_kernels.path.wat']).toContain('(func $ag_path_run (export "ag_path_run") (param i32) (result i32))');
    expect(written['sources/wasm/algoglyph_kernels.path.wat']).toContain('declared in crates/algoglyph-kernels/src/pathfinding/abi.rs');
  });

  it('cuts one plate\'s part out of the manifest', () => {
    const one = plateSources(manifest, 'foo')!;
    expect(one.plate.id).toBe('foo');
    expect(Object.keys(one.files).sort()).toEqual([...manifest.plates.foo.files].sort());
    expect(plateSources(manifest, 'nobody')).toBeNull();
    expect(plateFile('foo')).toBe('sources/plates/foo.json');
  });
});

describe('the pieces of the derivation', () => {
  it('names a tool, a language and a generator', () => {
    expect(toolName('algoglyph.graph.dijkstra')).toBe('algoglyph_graph_dijkstra');
    expect(['a.ts', 'a.rs', 'a.rhai', 'a.json', 'a.md', 'a.yaml', 'a.wat', 'a.txt'].map(langOf))
      .toEqual(['typescript', 'rust', 'rhai', 'json', 'markdown', 'yaml', 'wat', 'text']);
    expect(declaredGenerator('// generated by scripts/x.mjs\n')).toBe('scripts/x.mjs');
    expect(declaredGenerator('<!-- do not edit -->')).toBe('a generator its header names');
    expect(declaredGenerator('// written by hand\n')).toBeNull();
  });

  it('resolves TypeScript imports as the bundler does and walks their closure', () => {
    expect(tsImports('src/plates/foo/plate.ts', FILES['src/plates/foo/plate.ts'], tree))
      .toEqual(['src/core/plate.ts', 'src/plates/foo/helper.ts', 'src/plates/_shared/kit/draw.ts']);
    expect(tsClosure(['src/plates/_shared/kit/draw.ts', 'missing.ts'], tree)).toEqual(['src/plates/_shared/kit/draw.ts', 'src/plates/_shared/kit/index.ts']);
  });

  it('follows Rust uses within a crate and into another from a start only', () => {
    expect(rustUses('crates/algoglyph-kernels/src/pathfinding/abi.rs', FILES['crates/algoglyph-kernels/src/pathfinding/abi.rs'], tree).sort())
      .toEqual(['crates/algoglyph-kernels/src/contract.rs', 'crates/algoglyph-kernels/src/pathfinding/mod.rs', 'crates/algoglyph-kernels/src/pathfinding/search.rs']);
    expect(rustUses('crates/algoglyph-kernels/src/pathfinding/mod.rs', FILES['crates/algoglyph-kernels/src/pathfinding/mod.rs'], tree).sort())
      .toEqual(['crates/algoglyph-kernels/src/pathfinding/abi.rs', 'crates/algoglyph-kernels/src/pathfinding/search.rs']);
    const sup: Tree = { read: (p) => ({ 'c/k/src/a/b/x.rs': 'use super::y;\nuse super;\n', 'c/k/src/a/b/y.rs': '', 'c/k/src/a/b/mod.rs': '' } as Record<string, string>)[p] ?? null, list: () => [] };
    expect(rustUses('c/k/src/a/b/x.rs', 'use super::y;\nuse super::{};\n', sup).sort()).toEqual(['c/k/src/a/b/mod.rs', 'c/k/src/a/b/y.rs']);
    expect(rustClosure(['crates/algoglyph-lab/src/lib.rs'], tree)).toEqual([
      'crates/algoglyph-lab/src/lib.rs', 'crates/algoglyph-runtime/src/cell.rs', 'crates/algoglyph-runtime/src/script.rs',
    ]);
    expect(rustClosure(['crates/algoglyph-lab/src/lib.rs'], tree, 2, 1)).toEqual(['crates/algoglyph-lab/src/lib.rs']);
  });

  it('maps tools to entries by the registry, the package, the id and the entry', () => {
    const m = toolsByEntry(capabilities, entries);
    expect(m.get('foo')).toEqual([{ name: 'algoglyph_foo', why: expect.stringContaining('names the entry foo') }]);
    expect(m.get('baz')?.[0].why).toContain('capabilities.json lists baz');
    expect(m.get('bar')?.map((t) => t.why)).toEqual([expect.stringContaining('catalogue of algoglyph.graph.bar'),
      expect.stringContaining('the catalogue entry names algoglyph.extra.bar')]);
    // algoglyph.other.bar only has the name of the entry
    expect(m.get('bar')?.map((t) => t.name)).not.toContain('algoglyph_other_bar');
    expect(m.has('nobody')).toBe(false);
  });

  it('reads the wasm prefixes a source calls', () => {
    expect(wasmPrefixes(["ag_sort_run(); contractVersion('maze'); ask('euro', x); respond( 'path', y)"])).toEqual(['euro', 'maze', 'path', 'sort']);
  });
});

describe('the build plugin', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ag-sources-'));
  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it('lists the files of a tree that is no git checkout, skipping build and dependency folders', () => {
    mkdirSync(join(dir, 'src/x'), { recursive: true });
    mkdirSync(join(dir, 'node_modules/p'), { recursive: true });
    mkdirSync(join(dir, '.ai/repo/adrs'), { recursive: true });
    mkdirSync(join(dir, '.ai/repo/rules/project'), { recursive: true });
    writeFileSync(join(dir, 'src/x/a.ts'), 'a');
    writeFileSync(join(dir, 'node_modules/p/i.js'), 'x');
    writeFileSync(join(dir, '.ai/repo/adrs/0007-a-thing.md'), '---\ntitle: "A thing"\n---\n');
    writeFileSync(join(dir, '.ai/repo/rules/project/a-rule.v1.md'), '---\nid: project.a-rule\ntitle: A rule\n---\n');
    writeFileSync(join(dir, '.ai/repo/rules/project/no-id.v1.md'), '---\ntitle: none\n---\n');
    const files = trackedFiles(join(dir, 'missing-git-is-fine') === '' ? '' : dir).sort();
    expect(files).toContain('src/x/a.ts');
    expect(files.some((f) => f.startsWith('node_modules'))).toBe(false);
    const t = repoTree(dir, files);
    expect(t.read('src/x/a.ts')).toBe('a');
    expect(t.read('src/x/none.ts')).toBeNull();
    expect(t.read('src/x')).toBeNull();
    expect(t.list('src')).toEqual(['src/x/a.ts']);
    expect(t.list('.')).toHaveLength(files.length);
    expect(names(dir, files)).toEqual({
      adrs: [{ n: '0007', title: 'A thing', path: '.ai/repo/adrs/0007-a-thing.md' }],
      rules: [{ id: 'project.a-rule', title: 'A rule', path: '.ai/repo/rules/project/a-rule.v1.md' }],
    });
  });

  const wasmBytes = {
    'algoglyph_kernels.wasm': readFileSync('src/wasm/algoglyph_kernels.wasm'),
    'algoglyph_lab.wasm': readFileSync('src/wasm/algoglyph_lab.wasm'),
  };
  const registry = JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities as { id: string; cell?: { origin?: { kind?: string; entry?: string } } }[];
  const built = sourcesBuild({ root: process.cwd(), revision: 'test', wasm: wasmBytes, tools: new Set(registry.map((c) => toolName(c.id))) });

  it('gives every live plate of the repository a record whose files exist, each with its bytes recorded', () => {
    const live = Object.values(built.manifest.plates);
    expect(live.length).toBeGreaterThan(0);
    for (const p of live) {
      // the entry: the algorithm's folder README (ADR 0021), else its file in catalogue/entries
      const folder = `algorithms/${p.id}/README.md`;
      expect(p.files).toContain(existsSync(folder) ? folder : `catalogue/entries/${p.id}.md`);
      expect(p.files).toContain(p.docs);
      for (const f of p.files) {
        const r = built.manifest.files[f];
        expect(r, `${p.id}: ${f}`).toBeDefined();
        if (r.url.startsWith('sources/files/')) expect(createHash('sha256').update(readFileSync(f)).digest('hex')).toBe(r.sha256);
      }
    }
  });

  it('names the kernel that lies in its algorithm\'s folder, whatever its engine', () => {
    const seen = new Set<string>();
    for (const p of Object.values(built.manifest.plates)) for (const engine of ['array', 'geometry', 'signal', 'stochastic', 'string']) {
      const file = `algorithms/${p.id}/plate/${engine}.ts`;
      if (!existsSync(file)) continue;
      seen.add(engine);
      expect(p.files, p.id).toContain(file);
    }
    expect([...seen].sort()).toEqual(['array', 'geometry', 'signal', 'stochastic', 'string']);
  });

  it('gives every Rhai package\'s plate its script, its README as docs, its tool and the lab module', () => {
    const rhai = registry.filter((c) => c.cell?.origin?.kind === 'rhai');
    expect(rhai.length).toBeGreaterThan(0);
    for (const c of rhai) {
      const p = built.manifest.plates[c.cell!.origin!.entry!];
      expect(p, c.id).toBeDefined();
      expect(p.rhai).toMatch(/^algorithms\/.+\/algorithm\.rhai$/);
      expect(p.docs).toMatch(/README\.md$/);
      expect(p.tools.map((t) => t.name)).toContain(toolName(c.id));
      expect(p.files).toContain('sources/wasm/algoglyph_lab.lab.wat');
    }
    expect(built.names.adrs.length).toBeGreaterThan(0);
    expect(built.names.rules.length).toBeGreaterThan(0);
  });

  it('hands the page the bar\'s facts: tools where a tool covers a plate, docs where they are not the entry', () => {
    const facts = codeDocsFacts(built);
    for (const [id, tools] of Object.entries(facts.tools)) expect(tools).toEqual(built.manifest.plates[id].tools.map((t) => t.name));
    for (const [id, docs] of Object.entries(facts.docs)) expect(docs).not.toBe(`catalogue/entries/${id}.md`);
    // the try-it shell's packages: exactly the plates whose record names a Rhai package
    const withRhai = Object.values(built.manifest.plates).filter((p) => p.rhai);
    expect(withRhai.length).toBeGreaterThan(0);
    expect(facts.rhai).toEqual(Object.fromEntries(withRhai.map((p) => [p.id, p.rhai])));
    // a comparison lab has the tool that runs it, or the reason it has none, never both
    expect(facts.labs!.tools).toEqual({ sorting: ['algoglyph_lab_sorting'], 'graph-search': ['algoglyph_lab_graph-search'], 'shortest-paths': ['algoglyph_lab_shortest-paths'], 'strong-components': ['algoglyph_lab_strong-components'], 'union-find': ['algoglyph_lab_union-find'] });
    expect(Object.keys(facts.labs!.reasons).filter((l) => facts.labs!.tools[l])).toEqual([]);
    expect(Object.values(facts.labs!.reasons).every((t) => t.startsWith('TypeScript only: '))).toBe(true);
    expect(codeDocsModule(built)).toBe(`export default ${JSON.stringify(facts)};`);
  });

  it('serves the virtual module, emits every file, refuses a tool the build lacks and answers the dev server', () => {
    const plugin = sources({ revision: () => 'test' }) as unknown as Record<string, (...a: unknown[]) => unknown>;
    plugin.configResolved({ root: process.cwd() });
    expect(plugin.resolveId('virtual:code-docs')).toBe('\0virtual:code-docs');
    expect(plugin.resolveId('other')).toBeNull();
    expect(plugin.load('other')).toBeNull();
    expect(String(plugin.load('\0virtual:code-docs'))).toMatch(/^export default \{"tools":/);
    const emitted: Record<string, unknown> = {};
    const errors: string[] = [];
    const ctx = { emitFile: (f: { fileName: string; source: unknown }) => { emitted[f.fileName] = f.source; }, error: (m: string) => { errors.push(m); }, info: () => undefined };
    const bundle = Object.fromEntries(registry.map((c) => [`mcp/tools/${toolName(c.id)}.json`, {}]));
    plugin.generateBundle.call(ctx, {}, bundle);
    expect(errors).toEqual([]);
    expect(emitted['sources/manifest.json']).toBeDefined();
    expect(emitted['sources/names.json']).toBeDefined();
    expect(emitted['sources/plates/quicksort.json']).toBeDefined();
    expect(String(emitted['sources/wasm/algoglyph_lab.lab.wat'])).toContain('ag_lab_run');
    expect(Buffer.from(emitted['sources/files/src/core/plate.ts'] as Uint8Array).toString()).toBe(readFileSync('src/core/plate.ts', 'utf8'));
    const lacking = { ...bundle };
    delete lacking['mcp/tools/algoglyph_quicksort.json'];
    plugin.generateBundle.call(ctx, {}, lacking);
    expect(errors.join()).toContain('quicksort names the tool algoglyph_quicksort');

    let mw: (req: { url?: string }, res: unknown, next: () => void) => void = () => undefined;
    plugin.configureServer({ middlewares: { use: (f: typeof mw) => { mw = f; } } });
    const ask = (url: string) => {
      let body: unknown = null;
      let type = '';
      let passed = false;
      mw({ url }, { setHeader: (_: string, v: string) => { type = v; }, end: (b: unknown) => { body = b; } }, () => { passed = true; });
      return { body, type, passed };
    };
    expect(ask('/index.html').passed).toBe(true);
    expect(JSON.parse(String(ask('/sources/manifest.json').body)).schema).toBe('algoglyph.sources/v1');
    expect(ask('/sources/names.json').type).toBe('application/json');
    expect(String(ask('/sources/wasm/algoglyph_lab.lab.wat').body)).toContain('ag_lab_run');
    expect(JSON.parse(String(ask('/sources/plates/quicksort.json').body)).plate.id).toBe('quicksort');
    expect(ask('/sources/plates/nobody.json').passed).toBe(true);
    expect(String(ask('/sources/files/src/core/plate.ts').body)).toBe(readFileSync('src/core/plate.ts', 'utf8'));
    expect(ask('/sources/files/package.json').passed).toBe(true);
    expect(ask('/sources/other').passed).toBe(true);
  });
});
