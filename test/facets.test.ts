// Facets (catalogue/facets.yaml): sections across the wings at #/<id>, their members derived from
// the tags, or computed (`from: served-tools`, Try it over MCP: every live entry a served MCP tool
// belongs to, issue #98).
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { entryTools, toolName, toolTargets } from '../scripts/lib/algorithm-tools.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { DERIVED_FACETS, loadFacets, plateMode, RESERVED_ROUTES } from '../scripts/lib/catalogue.mjs';
import { CATALOGUE, facet, facetEntries, facetTools } from '../src/core/catalogue';
import { parseRoute } from '../src/core/route';

type Fixture = { id: string; tags: string[]; mode: string; file: string; status: string };
const entry = (id: string, mode: string, tags: string[], status = 'live'): Fixture =>
  ({ id, mode, tags, file: `catalogue/entries/${id}.md`, status });

function load(yaml: string, entries: Fixture[], code = true, capabilities: object[] = []) {
  const dir = mkdtempSync(join(tmpdir(), 'facets-'));
  writeFileSync(join(dir, 'facets.yaml'), yaml);
  const errors: string[] = [];
  const facets = loadFacets(dir, entries, RESERVED_ROUTES, code, errors, capabilities);
  return { facets, errors };
}

const FACET = (extra = '') => `version: 1
facets:
  - id: 3d
    title: Three dimensions
    summary: Every plate in three dimensions.
    tag: 3D
${extra}`;

describe('loadFacets', () => {
  const cube = entry('cube', 'webgl', ['3D']);
  const flat = entry('flat', '2d', ['graphs']);

  it('derives the members from the tag', () => {
    const { facets, errors } = load(FACET(), [cube, flat, entry('ray', '2d', ['3D'])]);
    expect(errors).toEqual([]);
    expect(facets).toEqual([{ id: '3d', title: 'Three dimensions', summary: 'Every plate in three dimensions.',
      tag: '3D', modes: [], entries: ['cube', 'ray'] }]);
  });

  it('is empty without a facets file', () => {
    const errors: string[] = [];
    expect(loadFacets(mkdtempSync(join(tmpdir(), 'facets-')), [], RESERVED_ROUTES, true, errors)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('refuses a plate drawn in its mode without its tag', () => {
    const { errors } = load(FACET('    mode: webgl\n'), [cube, entry('sky', 'webgl', ['physics'])]);
    expect(errors).toEqual([
      'catalogue/entries/sky.md: its plate draws in webgl, so it carries the tag 3D and belongs to the facet 3d',
    ]);
    expect(load(FACET('    mode: [webgl, three]\n'), [cube, entry('hall', 'three', [])]).errors).toEqual([
      'catalogue/entries/hall.md: its plate draws in three, so it carries the tag 3D and belongs to the facet 3d',
    ]);
    // without the code (a catalogue-only read) the mode is not derived, so it is not judged
    expect(load(FACET('    mode: webgl\n'), [cube, entry('sky', 'webgl', [])], false).errors).toEqual([]);
  });

  it('refuses its tag written in another case, which would leave the entry out', () => {
    expect(load(FACET(), [cube, entry('ball', '2d', ['3d'])]).errors).toEqual([
      'catalogue/entries/ball.md: the tag 3d is written 3D, or the facet 3d leaves the entry out',
    ]);
  });

  it('refuses an unknown mode, a facet nobody carries, a bad or taken id', () => {
    expect(load(FACET('    mode: voxel\n'), [cube]).errors[0]).toMatch(/mode must be one of/);
    expect(load(FACET(), [flat]).errors).toEqual(['catalogue/facets.yaml facets[0]: no entry carries the tag 3D']);
    expect(load(FACET().replace('id: 3d', 'id: Bad Id'), [cube]).errors[0]).toMatch(/id Bad Id must match/);
    for (const id of RESERVED_ROUTES) {
      expect(load(FACET().replace('id: 3d', `id: ${id}`), [cube]).errors)
        .toContain(`catalogue/facets.yaml facets[0]: id ${id} is already a route of the site`);
    }
    const twice = `${FACET()}  - id: 3d\n    title: Again\n    summary: Again.\n    tag: 3D\n`;
    expect(load(twice, [cube]).errors).toContain('catalogue/facets.yaml facets[1]: duplicate id 3d');
    expect(load(FACET().replace('    summary: Every plate in three dimensions.\n', ''), [cube]).errors)
      .toEqual(['catalogue/facets.yaml facets[0]: title, summary and tag are required']);
  });

  it('reserves exactly the first segments the router reads before a facet', () => {
    const src = readFileSync(join(__dirname, '../src/core/route.ts'), 'utf8');
    const listed = /!\[([^\]]+)\]\.includes\(parts\[0\]\)/.exec(src)?.[1];
    expect(listed?.split(',').map((s) => s.trim().replace(/'/g, ''))).toEqual(RESERVED_ROUTES);
  });
});

const rhai = (id: string, path: string) => ({ id, cell: { origin: { kind: 'rhai', path } } });
const rust = (id: string, catalogue: string[] = []) => ({ id, catalogue, cell: { origin: { kind: 'rust' } } });

const DERIVED = (extra = '') => `version: 1
facets:
  - id: try-mcp
    title: Try it over MCP
    summary: Every plate an agent can call.
    from: served-tools
${extra}`;

describe('the derived facet (from: served-tools)', () => {
  const entries = [entry('gcd', '2d', []), entry('filter', '2d', []), entry('maze', 'three', ['3D']),
    entry('soon', '2d', [], 'planned'), entry('plain', '2d', [])];
  const caps = [
    rhai('algoglyph.gcd', 'algorithms/gcd/algorithm.rhai'),
    rust('algoglyph.filter.one-euro', ['filter']),
    // two tools for one entry, and a tool whose entry is planned: only live entries are members
    rust('algoglyph.maze.generate', ['maze', 'soon']),
    rust('algoglyph.maze.solve', ['maze']),
    // named like an entry, linked to none: a similarity of names is never a link
    rust('algoglyph.plain'),
    // a Rhai origin outside a folder belongs to nothing
    rhai('algoglyph.stray', 'packages/stray.rhai'),
  ];

  it('links a capability to its entries by origin.path or catalogue, and names its tool', () => {
    expect(toolName('algoglyph.filter.one-euro')).toBe('algoglyph_filter_one-euro');
    expect(toolTargets(caps[0])).toEqual([{ id: 'gcd', via: 'origin.path', evidence: 'algorithms/gcd/algorithm.rhai' }]);
    expect(toolTargets(caps[2]).map((t) => t.id)).toEqual(['maze', 'soon']);
    expect(toolTargets(caps[5])).toEqual([]);
    expect(toolTargets({ id: 'algoglyph.none' })).toEqual([]);
    const tools = entryTools(['gcd', 'filter', 'maze', 'plain'], [...caps, rust('algoglyph.maze.generate', ['maze'])]);
    expect([...tools]).toEqual([
      ['gcd', ['algoglyph_gcd']],
      ['filter', ['algoglyph_filter_one-euro']],
      ['maze', ['algoglyph_maze_generate', 'algoglyph_maze_solve']],
    ]);
  });

  it('computes its members, live and in entry order, each with its tools', () => {
    const { facets, errors } = load(DERIVED(), entries, true, caps);
    expect(errors).toEqual([]);
    expect(facets).toEqual([{ id: 'try-mcp', title: 'Try it over MCP', summary: 'Every plate an agent can call.',
      from: 'served-tools', modes: [], entries: ['gcd', 'filter', 'maze'],
      tools: { gcd: ['algoglyph_gcd'], filter: ['algoglyph_filter_one-euro'], maze: ['algoglyph_maze_generate', 'algoglyph_maze_solve'] } }]);
    expect(facetTools(facets[0], 'maze')).toEqual(['algoglyph_maze_generate', 'algoglyph_maze_solve']);
    expect(facetTools(facets[0], 'plain')).toEqual([]);
    expect(facetTools(undefined, 'gcd')).toEqual([]);
  });

  it('sits beside a tag facet in one file', () => {
    const both = `${FACET()}${DERIVED().replace('version: 1\nfacets:\n', '')}`;
    const { facets, errors } = load(both, entries, true, caps);
    expect(errors).toEqual([]);
    expect(facets.map((f: { id: string }) => f.id)).toEqual(['3d', 'try-mcp']);
    expect(facets[0].entries).toEqual(['maze']);
  });

  it('refuses a facet that is neither a tag facet nor a derived one', () => {
    const neither = FACET().replace('    tag: 3D\n', '');
    expect(load(neither, entries, true, caps).errors).toEqual([
      `catalogue/facets.yaml facets[0]: a facet names a tag (its members carry it) or from: ${DERIVED_FACETS.join(' | ')} (its members are derived), and this one names neither`,
    ]);
    expect(load(neither, entries, true, caps).facets).toEqual([]);
  });

  it('refuses an unknown source, a tag or mode beside a source, and a missing title', () => {
    expect(load(DERIVED().replace('served-tools', 'popular'), entries, true, caps).errors)
      .toEqual([`catalogue/facets.yaml facets[0]: from popular is not a derived facet (${DERIVED_FACETS.join(', ')})`]);
    for (const extra of ['    tag: 3D\n', '    mode: webgl\n']) {
      expect(load(DERIVED(extra), entries, true, caps).errors)
        .toEqual(['catalogue/facets.yaml facets[0]: a derived facet (from: served-tools) computes its members, so it names no tag and no mode']);
    }
    expect(load(DERIVED().replace('    title: Try it over MCP\n', ''), entries, true, caps).errors)
      .toEqual(['catalogue/facets.yaml facets[0]: title and summary are required']);
    expect(load(DERIVED().replace('id: try-mcp', 'id: mcp'), entries, true, caps).errors)
      .toContain('catalogue/facets.yaml facets[0]: id mcp is already a route of the site');
  });

  it('refuses a derived facet with no member, judged only with the code', () => {
    const none = [rust('algoglyph.plain')];
    expect(load(DERIVED(), entries, true, none).errors).toEqual(['catalogue/facets.yaml facets[0]: no live entry has a served MCP tool']);
    expect(load(DERIVED(), entries, false, none).errors).toEqual([]);
  });
});

describe('the derived facet (from: complete)', () => {
  const entries = [entry('whole', '2d', []), entry('owing', '2d', []), entry('soon', '2d', [], 'planned')];
  const text = DERIVED().replace('from: served-tools', 'from: complete');
  const judged = (list: string | null, code = true) => {
    const root = mkdtempSync(join(tmpdir(), 'facets-complete-'));
    mkdirSync(join(root, 'catalogue'));
    writeFileSync(join(root, 'catalogue/facets.yaml'), text);
    if (list !== null) { mkdirSync(join(root, 'config')); writeFileSync(join(root, 'config/algorithm-completeness.yaml'), list); }
    const errors: string[] = [];
    return { facets: loadFacets(join(root, 'catalogue'), entries, RESERVED_ROUTES, code, errors), errors };
  };

  it('holds the live entries the list says owe nothing, and links no tools', () => {
    const { facets, errors } = judged('owed:\n  owing: [lean]\n');
    expect(errors).toEqual([]);
    expect(facets[0]).toEqual({ id: 'try-mcp', title: 'Try it over MCP', summary: 'Every plate an agent can call.',
      from: 'complete', modes: [], entries: ['whole'] });
    expect(judged('').facets[0].entries).toEqual(['whole', 'owing']);
  });

  it('is refused empty with the code, and holds nothing without a list', () => {
    expect(judged(null).errors).toEqual(['catalogue/facets.yaml facets[0]: no live entry is complete']);
    expect(judged(null, false).errors).toEqual([]);
  });
});

describe('the Try it over MCP facet', () => {
  const f = facet('try-mcp')!;
  const registry: { id: string; catalogue?: string[]; cell?: { origin?: { kind?: string; path?: string } } }[] =
    JSON.parse(readFileSync(join(__dirname, '../public/capabilities.json'), 'utf8')).capabilities;
  const live = CATALOGUE.entries.filter((e) => e.status === 'live');

  it('holds exactly the live entries a served tool belongs to, each linked to a served tool', () => {
    expect(f.from).toBe('served-tools');
    expect(f.tag).toBeUndefined();
    const served = new Set(registry.map((c) => toolName(c.id)));
    const linked = new Set(registry.flatMap((c) => toolTargets(c).map((t) => t.id)));
    expect(f.entries).toEqual(live.filter((e) => linked.has(e.id)).map((e) => e.id));
    expect(f.entries.length).toBeGreaterThan(0);
    for (const id of f.entries) {
      expect(f.tools?.[id]?.length, id).toBeGreaterThan(0);
      for (const t of f.tools?.[id] ?? []) expect(served.has(t), t).toBe(true);
    }
    expect(Object.keys(f.tools ?? {}).sort()).toEqual([...f.entries].sort());
  });

  it('is routed at #/try-mcp like every facet', () => {
    expect(parseRoute('#/try-mcp')).toMatchObject({ view: 'browse', facet: 'try-mcp', key: '' });
    expect(parseRoute('#/try-mcp?view=running')).toMatchObject({ facet: 'try-mcp', running: true });
    expect(facetEntries('try-mcp').map((e) => e.id).sort()).toEqual([...f.entries].sort());
  });
});

describe('plateMode', () => {
  it('reads the mode from the plate code and refuses an entry that states another', () => {
    const errors: string[] = [];
    const e: { file: string; mode?: string } = { file: 'catalogue/entries/ray.md' };
    plateMode(e, "const plate = {\n  mode: 'webgl',\n};", errors);
    expect(e.mode).toBe('webgl');
    plateMode(e, "  mode: '2d',", errors);
    expect(errors).toEqual(['catalogue/entries/ray.md: mode webgl, but its plate.ts draws in 2d']);
    expect(e.mode).toBe('2d');
    plateMode(e, 'no mode here', errors);
    expect(e.mode).toBe('2d');
  });
});

describe('the 3D facet', () => {
  const f = facet('3d')!;

  it('gathers every plate drawn in WebGL or three.js and the four ray tracers', () => {
    const ids = f.entries;
    for (const e of CATALOGUE.entries) if (e.mode === 'webgl' || e.mode === 'three') expect(ids).toContain(e.id);
    for (const id of ['ray-casting-bvh', 'whitted-ray-tracing', 'path-tracing', 'sphere-tracing']) {
      expect(ids).toContain(id);
    }
    expect(ids.every((id) => CATALOGUE.entries.find((e) => e.id === id)?.tags.includes('3D'))).toBe(true);
  });

  it('gathers the plates that project their scene onto a 2D canvas', () => {
    for (const id of ['fibonacci-sphere', 'spinning-bodies', 'crystal-diffraction', 'spin-precession']) {
      expect(f.entries).toContain(id);
    }
  });

  it('lists its entries in catalogue order', () => {
    const order = CATALOGUE.entries.map((e) => e.id);
    const listed = facetEntries('3d').map((e) => e.id);
    expect(listed).toHaveLength(f.entries.length);
    expect(listed).toEqual([...listed].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
    expect(facetEntries('nothing')).toEqual([]);
  });

  it('is routed at #/3d with its status filter, and an unknown facet goes home', () => {
    expect(parseRoute('#/3d')).toMatchObject({ view: 'browse', facet: '3d', key: '' });
    expect(parseRoute('#/3d?status=planned')).toMatchObject({ facet: '3d', status: 'planned' });
    expect(parseRoute('#/3d/more').facet).toBeUndefined();
    expect(parseRoute('#/3d').running).toBeUndefined();
    expect(parseRoute('#/3d?view=running')).toMatchObject({ facet: '3d', running: true });
    expect(parseRoute('#/3d?status=live&view=running')).toMatchObject({ status: 'live', running: true });
    expect(parseRoute('#/3d?view=pictures').running).toBeUndefined();
    // a node runs its cards too (the browse page's Run all), with its status kept
    expect(parseRoute('#/c/physics?view=running')).toMatchObject({ view: 'browse', key: 'physics', running: true });
    expect(parseRoute('#/c/physics?status=live&view=running')).toMatchObject({ status: 'live', running: true });
    expect(parseRoute('#/c/physics').running).toBeUndefined();
    expect(parseRoute('#/nope').facet).toBeUndefined();
  });
});
