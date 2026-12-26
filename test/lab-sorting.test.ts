// The labs an outside caller can run (ADR 0038), through the lab module's own MCP server: every
// entry of the sorting lab counts what its plate counts on the same keys, or says why it does not;
// and the oracle of scripts/mcp-proof.mjs (scripts/lib/lab-oracle.mjs) accepts the true answers of
// every lab and refuses each planted lie.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { rng } from '../scripts/lib/mcp-certificates-core.mjs';
import { LAB_CASES } from '../scripts/lib/lab-oracle.mjs';
import { CapabilityHost } from '../src/core/capability-host';
import { input, SHAPES, trace, type ArrayKernel } from '../src/engines/array/trace';
import { ENTRIES } from '../src/core/catalogue';
import { sidecarKernel } from '../src/kernels/sorting-wasm/_adapter';

const host = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const files = import.meta.glob<ArrayKernel>('../src/kernels/array/[!_]*.ts', { import: 'kernel', eager: true });

interface Run {
  entry: string; status: string; work: number; counts_as_plate: boolean; differs: string | null;
  measures: { comparisons: number; swaps: number; writes: number; aux_writes: number };
}
const ask = (tool: string, args: unknown) => {
  const r = host.call(tool, args);
  return { refused: r.isError, answer: JSON.parse(r.text) };
};
// the plate's own shapes, and keys they never draw: all equal, two values, wide gaps, short lists
const r = rng(68);
const drawn = Array.from({ length: 120 }, (_, i) => {
  const top = [2, 6, 40, 3000][i % 4];
  return Array.from({ length: 1 + Math.floor(r() * 24) }, () => 1 + Math.floor(r() * top));
});
const inputs = [...SHAPES.flatMap((s) => [1, 16, 37, 64].map((n) => input(s, n, 11 + n))),
  Array(9).fill(5), Array(16).fill(1), [1, 1025, 2049, 1, 1025], ...drawn];
const runs = inputs.map((keys) => ask('algoglyph_lab_sorting', { keys }).answer.runs as Run[]);
const live = ENTRIES.filter((e) => e.status === 'live' && e.labs.includes('sorting')).map((e) => e.id);

describe('algoglyph_lab_sorting', () => {
  it('runs every live entry of the lab, in the lab\'s order', () => {
    for (const r of runs) expect(r.map((x) => x.entry)).toEqual(live);
  });

  it.each(live.map((id, i) => [id, i] as const))('counts %s as its plate does, or says why not', async (id, i) => {
    const plate = files[`../src/kernels/array/${id}.ts`] ?? await sidecarKernel(id);
    const pairs = inputs.map((keys, k) => {
      const { counts: c, truncated } = trace(plate, keys);
      expect(truncated).toBe(false);
      const m = runs[k][i].measures;
      return { plate: [c.compares, c.swaps, c.writes - 2 * c.swaps, c.auxWrites], tool: [m.comparisons, m.swaps, m.writes, m.aux_writes] };
    });
    const { counts_as_plate: claimed, differs } = runs[0][i];
    if (claimed) {
      expect(differs).toBeNull();
      for (const p of pairs) expect(p.tool).toEqual(p.plate);
    } else {
      expect(differs).toBeTruthy();
      // a difference that is gone is no longer said
      expect(pairs.some((p) => String(p.tool) !== String(p.plate))).toBe(true);
    }
  });
});

describe('the oracle of the lab tools', () => {
  it.each(Object.entries(LAB_CASES))('%s: accepts the true answers, sees the change, and the bad request is refused', (tool, c) => {
    const [valid, changed] = [ask(tool, c.valid), ask(tool, c.changed)];
    expect([valid.refused, changed.refused]).toEqual([false, false]);
    expect(c.judge(c.valid, valid.answer)).toEqual([]);
    expect(c.judge(c.changed, changed.answer)).toEqual([]);
    expect(c.judge(c.valid, changed.answer)).not.toEqual([]);
    const bad = ask(tool, c.invalid);
    expect([bad.refused, bad.answer.error.code, bad.answer.error.reason]).toEqual([true, ...c.refusal]);
  });

  type Lie = [string, (a: { [k: string]: any }) => void, RegExp]; // eslint-disable-line @typescript-eslint/no-explicit-any
  const run = (a: { [k: string]: any }, entry: string) => a.runs.find((r: Run) => r.entry === entry); // eslint-disable-line @typescript-eslint/no-explicit-any
  const sortingLies: Lie[] = [
    ['another lab', (a) => { a.lab = 'another'; }, /of the lab another/],
    ['a swapped ranking', (a) => { a.ranking.reverse(); }, /ranking/],
    ['a difference denied', (a) => { run(a, 'quicksort').counts_as_plate = true; }, /disagree/],
    ['an unsorted output', (a) => { a.input.sorted.reverse(); }, /in order/],
    ['a wrong inversion count', (a) => { a.input.inversions++; }, /inversions/],
    ['a missing run', (a) => { a.runs.pop(); a.ranking = []; }, /entries asked for/],
    ['a truncated run', (a) => { run(a, 'heapsort').status = 'truncated'; }, /heapsort: truncated/],
    ['work that is not its counts', (a) => { run(a, 'heapsort').work++; }, /sum of its counts/],
    ['a comparison hidden', (a) => { run(a, 'insertion-sort').measures.comparisons--; }, /theory says/],
  ];
  it.each(sortingLies)('sorting: refuses %s', (_, lie, why) => {
    const { valid } = LAB_CASES.algoglyph_lab_sorting;
    const req = { ...valid, entries: ['heapsort', 'insertion-sort', 'quicksort', 'selection-sort'] };
    const { answer } = ask('algoglyph_lab_sorting', req);
    const { judge } = LAB_CASES.algoglyph_lab_sorting;
    expect(judge(req, answer)).toEqual([]);
    lie(answer);
    expect(judge(req, answer).join('\n')).toMatch(why);
  });

  const [B, D] = ['breadth-first-search', 'depth-first-search'];
  const searchLies: Lie[] = [
    ['a cell too many', (a) => { a.input.cells++; }, /cells and/],
    ['a path denied', (a) => { run(a, B).measures.found = false; }, /found is false/],
    ['a path cut short', (a) => { run(a, B).measures.path.pop(); }, /ends or length/],
    ['a jump over the wall', (a) => { run(a, D).measures.path.splice(1, 1); }, /leaves the open cells/],
    ['a longer path called shortest', (a) => { run(a, B).measures.path_length += 2; }, /the shortest is/],
    ['too few cells taken', (a) => { run(a, B).work = 1; }, /cells taken/],
    ['a cell not counted', (a) => { run(a, D).work--; }, /recursive walk/],
  ];
  it.each(searchLies)('graph search: refuses %s', (_, lie, why) => {
    const { valid, judge } = LAB_CASES['algoglyph_lab_graph-search'];
    const { answer } = ask('algoglyph_lab_graph-search', valid);
    lie(answer);
    expect(judge(valid, answer).join('\n')).toMatch(why);
  });

  const wayLies: Lie[] = [
    ['an edge too many', (a) => { a.input.edges++; }, /described as/],
    ['a run left out', (a) => { a.runs.pop(); }, /not the entries/],
    ['a longer way called shortest', (a) => { run(a, 'dijkstra').measures.distances[1] = 7; }, /dijkstra: the distances/],
    ['a run that gave up', (a) => { run(a, 'bellman-ford').status = 'truncated'; }, /bellman-ford: truncated/],
    ['fewer writes than vertices', (a) => { run(a, 'dag-shortest-paths').work = 1; }, /1 distances written/],
    ['more writes than edges', (a) => { run(a, 'dag-shortest-paths').work = 7; }, /7 distances written/],
  ];
  it.each(wayLies)('shortest paths: refuses %s', (_, lie, why) => {
    const { valid, judge } = LAB_CASES['algoglyph_lab_shortest-paths'];
    const { answer } = ask('algoglyph_lab_shortest-paths', valid);
    expect(judge(valid, answer)).toEqual([]);
    lie(answer);
    expect(judge(valid, answer).join('\n')).toMatch(why);
  });

  it('shortest paths: judges negative weights, a vertex out of reach and a graph without edges', () => {
    const { judge } = LAB_CASES['algoglyph_lab_shortest-paths'];
    for (const req of [
      { vertices: 4, source: 0, edges: [[0, 1, 4], [0, 2, 5], [2, 1, -3]] },
      { vertices: 2, source: 1, edges: [] },
    ]) expect(judge(req, ask('algoglyph_lab_shortest-paths', req).answer)).toEqual([]);
  });

  const ringLies: Lie[] = [
    ['an edge too many', (a) => { a.input.edges++; }, /described as/],
    ['a run left out', (a) => { a.runs.pop(); }, /not the entries/],
    ['two components joined', (a) => { const m = run(a, 'tarjan-scc').measures; m.components = [[0, 1, 2, 3, 4], [5]]; m.count = 2; }, /tarjan-scc: 2 components/],
    ['a search too few', (a) => { run(a, 'kosaraju-scc').measures.passes = 1; }, /in 1 passes/],
  ];
  it.each(ringLies)('strong components: refuses %s', (_, lie, why) => {
    const { valid, judge } = LAB_CASES['algoglyph_lab_strong-components'];
    const { answer } = ask('algoglyph_lab_strong-components', valid);
    expect(judge(valid, answer)).toEqual([]);
    lie(answer);
    expect(judge(valid, answer).join('\n')).toMatch(why);
  });

  const setLies: Lie[] = [
    ['a connection too many', (a) => { a.input.pairs++; }, /described as/],
    ['a run left out', (a) => { a.runs.pop(); }, /not the entries/],
    ['a run of another entry', (a) => { a.runs[0].entry = 'kruskal-mst'; }, /not the entries/],
    ['two sets joined', (a) => { run(a, 'quick-find').measures.components = 2; }, /quick-find: 2 sets/],
    ['a deeper forest', (a) => { run(a, 'quick-union').measures.deepest++; }, /quick-union: its deepest site/],
    ['an access too few', (a) => { run(a, 'path-compression').work--; }, /path-compression: \d+ accesses/],
    ['a dearer connection', (a) => { run(a, 'union-by-rank').measures.dearest++; }, /for the dearest connection/],
  ];
  it.each(setLies)('union-find: refuses %s', (_, lie, why) => {
    const { valid, judge } = LAB_CASES['algoglyph_lab_union-find'];
    const { answer } = ask('algoglyph_lab_union-find', valid);
    expect(judge(valid, answer)).toEqual([]);
    lie(answer);
    expect(judge(valid, answer).join('\n')).toMatch(why);
  });

  it('graph search: judges a goal nothing reaches', () => {
    const { valid, judge } = LAB_CASES['algoglyph_lab_graph-search'];
    const closed = { ...valid, grid: { ...valid.grid, walls: [...valid.grid.walls, [10, 2]] } };
    const { answer } = ask('algoglyph_lab_graph-search', closed);
    expect(judge(closed, answer)).toEqual([]);
    run(answer, D).work--;
    expect(judge(closed, answer).join('\n')).toMatch(/no path, yet/);
  });
});
