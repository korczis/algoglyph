// Facets (catalogue/facets.yaml): sections across the wings, derived from the tags, at #/<id>.
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM shared with the node tooling
import { loadFacets, plateMode, RESERVED_ROUTES } from '../scripts/lib/catalogue.mjs';
import { CATALOGUE, facet, facetEntries } from '../src/core/catalogue';
import { parseRoute } from '../src/core/route';

type Fixture = { id: string; tags: string[]; mode: string; file: string };
const entry = (id: string, mode: string, tags: string[]): Fixture =>
  ({ id, mode, tags, file: `catalogue/entries/${id}.md` });

function load(yaml: string, entries: Fixture[], code = true) {
  const dir = mkdtempSync(join(tmpdir(), 'facets-'));
  writeFileSync(join(dir, 'facets.yaml'), yaml);
  const errors: string[] = [];
  const facets = loadFacets(dir, entries, RESERVED_ROUTES, code, errors);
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
    expect(load(FACET().replace('    tag: 3D\n', ''), [cube]).errors)
      .toEqual(['catalogue/facets.yaml facets[0]: title, summary and tag are required']);
  });

  it('reserves exactly the first segments the router reads before a facet', () => {
    const src = readFileSync(join(__dirname, '../src/core/route.ts'), 'utf8');
    const listed = /!\[([^\]]+)\]\.includes\(parts\[0\]\)/.exec(src)?.[1];
    expect(listed?.split(',').map((s) => s.trim().replace(/'/g, ''))).toEqual(RESERVED_ROUTES);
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
