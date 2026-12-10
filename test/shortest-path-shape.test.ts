// The one shortest-path request normaliser (asGraphRequest, scripts/lib/mcp-certificates-core.mjs)
// and the labs' projection of it (shortestPath, scripts/lib/certified-labs.mjs): either served
// shape is read whole, never field by field, and a request that is neither is refused.
import { describe, expect, it } from 'vitest';
import { asGraphRequest, CERTIFIED } from '../scripts/lib/mcp-certificates-core.mjs';
import { forge, MEASURES, shortestPath } from '../scripts/lib/certified-labs.mjs';
import { loadLabs } from '../scripts/lib/certified-labs-data.mjs';

const edges = [{ from: 'A', to: 'B', cost: 1 }, { from: 'B', to: 'C', cost: 2 }];
const graph = { input: { kind: 'graph', graph: { edges } }, params: { start: 'A', target: 'C' } };
const flat = { edges, start: 'A', target: 'C' };

describe('a shortest-path request, in either served shape', () => {
  it('a graph request is already the graph shape, returned as it is', () => {
    expect(asGraphRequest(graph)).toBe(graph);
  });
  it('a flat request becomes the graph shape', () => {
    expect(asGraphRequest(flat)).toEqual(graph);
  });
  it('projects to the same edges, start and target from both shapes', () => {
    expect(shortestPath(graph)).toEqual({ edges, start: 'A', target: 'C' });
    expect(shortestPath(flat)).toEqual(shortestPath(graph));
  });
  it('the package tool certifies through the same normaliser as the graph tool', () => {
    const answer = { status: 'found', cost: 3, path: ['A', 'B', 'C'] };
    expect(CERTIFIED.algoglyph_dijkstra.certify(flat, answer)).toEqual(CERTIFIED.algoglyph_graph_dijkstra.certify(graph, answer));
  });
});

describe('a malformed request is refused, never half read', () => {
  it('a graph request without params does not pick up top-level start and target', () => {
    expect(() => asGraphRequest({ input: { graph: { edges } }, start: 'A', target: 'C' })).toThrow(/needs params/);
    expect(() => shortestPath({ input: { graph: { edges } }, start: 'A', target: 'C' })).toThrow(/needs params/);
  });
  it('a graph request whose edges are not a list', () => {
    expect(() => asGraphRequest({ input: { graph: {} }, params: { start: 'A', target: 'C' } })).toThrow(/input\.graph\.edges, a list/);
  });
  it('a request of neither shape', () => {
    expect(() => asGraphRequest({ start: 'A', target: 'C' })).toThrow(/not a shortest-path request/);
    expect(() => asGraphRequest(null)).toThrow(/not a shortest-path request/);
  });
});

describe('a malformed request through the certified tool is a failed verdict, never a throw', () => {
  const tool = CERTIFIED.algoglyph_dijkstra;
  const answer = { status: 'found', cost: 3, path: ['A', 'B', 'C'], expansions: 3, pushed: 3, stale_skipped: 0 };
  const malformed = [{ input: { graph: { edges } }, start: 'A', target: 'C' }, { start: 'A', target: 'C' }, null];
  for (const req of malformed) {
    it(`certify, predict and mutants on ${JSON.stringify(req)}`, () => {
      const v = tool.certify(req, answer);
      expect(v.ok).toBe(false);
      expect(v.reasons.join()).toMatch(/needs params|not a shortest-path request/);
      expect(tool.predict(req, answer)).toBe(false);
      expect(tool.mutants(answer, req)).toEqual({});
    });
  }
  it('the lab forges nothing for it, as for a refusal', () => {
    const lab = loadLabs().labs.find((l: { id: string }) => l.id === 'dijkstra-package')!;
    expect(lab).toBeDefined();
    expect(forge(lab, { start: 'A', target: 'C' }, answer)).toBeNull();
    expect(forge(lab, flat, answer)).not.toBeNull();
  });
});

describe('the chart measures read each shape once', () => {
  it('counts edges and vertices of a graph request, a flat one and a topological-sort request', () => {
    expect(MEASURES.edges(graph, {})).toBe(2);
    expect(MEASURES.edges(flat, {})).toBe(2);
    expect(MEASURES.vertices(graph, {})).toBe(3);
    expect(MEASURES.vertices(flat, {})).toBe(3);
    const topo = { edges: [[0, 1], [1, 2]], vertices: 4 };
    expect(MEASURES.edges(topo, {})).toBe(2);
    expect(MEASURES.vertices(topo, {})).toBe(4);
    expect(MEASURES.edges({}, {})).toBe(0);
  });
});
