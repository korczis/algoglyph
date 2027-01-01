// The Algorithm Contract of connected components: the shared graph suite, and what only this one can
// say: the labels do not depend on the order of the edges, and one more edge joins at most two pieces.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MAX_EDGES, MAX_VERTICES } from '../../../src/contract/connected-components.mjs';
import { graphContractSuite, longPath, randomEdges } from '../../../test/support/graph-contract';

const seeded = (seed: number) => { const vertices = 1 + (seed % 14); return { vertices, edges: randomEdges(vertices, seed % 11, seed) }; };

describe('connected components under its contract', () => {
  const { run } = graphContractSuite({
    id: 'connected-components',
    seeded,
    bounds: [
      { vertices: MAX_VERTICES, edges: randomEdges(MAX_VERTICES, MAX_EDGES, 5) },
      { vertices: MAX_VERTICES, edges: longPath(MAX_VERTICES, MAX_EDGES) },
      { vertices: MAX_VERTICES, edges: [] },
    ],
    doctored: [
      { name: 'one piece too many', edit: (g) => ({ ...g, count: g.count + 1 }), names: ['component-counts-recount'] },
      { name: 'the largest piece one larger', edit: (g) => ({ ...g, largest: g.largest + 1 }), names: ['component-counts-recount'] },
    ],
    drawn: [['data-state="no label yet"', 0], [', on the stack"', 0]],
  });

  it('is what docs/ARCHITECTURE.md says weapon relies on', () => {
    const { capabilities } = JSON.parse(readFileSync('public/capabilities.json', 'utf8'));
    const own = capabilities.find((c: { id: string }) => c.id === 'algoglyph.connected-components');
    const { vertices, edges } = own.input_schema.properties;
    expect([vertices.maximum, edges.maxItems]).toEqual([MAX_VERTICES, MAX_EDGES]);
    expect([...own.input_schema.required].sort()).toEqual(['edges', 'vertices']);
    expect(own.output_schema.properties.comp.type).toBe('array');
    const said = readFileSync('docs/ARCHITECTURE.md', 'utf8').replace(/\s+/g, ' ');
    expect(said).toContain(`this capability's own, ${MAX_VERTICES} vertices and ${MAX_EDGES} edges`);
  });

  it('gives the same labels whatever the order and the direction of the edges', async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = seeded(seed);
      const turned = { ...g, edges: [...g.edges].reverse().map(([u, v]) => [v, u]) };
      expect((await run(turned)).output!.comp, `seed ${seed}`).toEqual((await run(g)).output!.comp);
    }
  });

  it('loses at most one piece to one more edge, and exactly one when its ends lay apart', async () => {
    for (let seed = 1; seed <= 40; seed++) {
      const g = seeded(seed), [u, v] = [seed % g.vertices, (seed * 5) % g.vertices];
      const before = (await run(g)).output!;
      const after = (await run({ ...g, edges: [...g.edges, [u, v]] })).output!;
      expect(before.count - after.count, `seed ${seed}`).toBe(before.comp[u] === before.comp[v] ? 0 : 1);
    }
  });
});
