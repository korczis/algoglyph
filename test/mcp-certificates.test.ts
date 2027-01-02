// Proof-carrying MCP answers (ADR 0026, rule project.mcp-answers-certified). Seeded requests go
// through the native server's own `tools/call` (the lab module, as WebMCP, the MCP routes and the
// stdio host answer them); each answer is judged by its certificate, by an exact prediction of the
// documented strategy, and every checker must reject every corrupted answer (mutation testing).
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CapabilityHost } from '../src/core/capability-host';
import { CERTIFIED, SORT_CERTIFICATE, UNCERTIFIED, classify, certifyGcd, certifyAstar, certifyShortestPath, certifyTopologicalSort, estimateIsExact, randomAstar, rng, shuffle } from '../scripts/lib/mcp-certificates.mjs';
import { UNCERTIFIED as CORE_UNCERTIFIED, sortingCandidates } from '../scripts/lib/mcp-certificates-core.mjs';

const SEEDS = 300;
const lab = new CapabilityHost((await WebAssembly.instantiate(readFileSync('src/wasm/algoglyph_lab.wasm'), {})).instance.exports);
const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8')) as { capabilities: { id: string; summary?: string }[] };

describe('the certified tools', () => {
  it('are tools the registry serves, and every other served tool is classified', () => {
    const served = manifest.capabilities.map((c) => c.id.replaceAll('.', '_'));
    expect(classify(served)).toEqual([]);
    expect(served.length).toBe(Object.keys(CERTIFIED).length + Object.keys(UNCERTIFIED).length);
    // every tool the manifest says sorts integer keys is a candidate with the sorting certificate
    const sorting = manifest.capabilities.filter((c) => /^Sort (a list|one row) of (non-negative )?integer keys\b/.test((c as { summary?: string }).summary ?? ''));
    expect(sorting.length).toBeGreaterThan(0);
    for (const c of sorting) expect(UNCERTIFIED[c.id.replaceAll('.', '_')], c.id).toEqual({ status: 'candidate', certificate: SORT_CERTIFICATE });
    // negative controls: a new tool, a dropped tool, a decision without its reason
    expect(classify([...served, 'algoglyph_new-tool'])).toEqual(['algoglyph_new-tool: served, neither certified nor classified']);
    expect(classify(served.filter((t) => t !== 'algoglyph_graph_dijkstra'))).toEqual(['algoglyph_graph_dijkstra: classified, but not served']);
    const saved = UNCERTIFIED['algoglyph_heapsort'];
    try {
      (UNCERTIFIED as Record<string, unknown>)['algoglyph_heapsort'] = { status: 'none' };
      expect(classify(served)).toEqual(['algoglyph_heapsort: uncertified without a reason']);
      (UNCERTIFIED as Record<string, unknown>)['algoglyph_heapsort'] = { status: 'candidate' };
      expect(classify(served)).toEqual(['algoglyph_heapsort: a candidate names no certificate']);
      (UNCERTIFIED as Record<string, unknown>)['algoglyph_heapsort'] = { status: 'maybe', reason: 'x' };
      expect(classify(served)).toEqual(['algoglyph_heapsort: unknown status maybe']);
      (UNCERTIFIED as Record<string, unknown>)['algoglyph_graph_dijkstra'] = { status: 'none', reason: 'x' };
      (UNCERTIFIED as Record<string, unknown>)['algoglyph_heapsort'] = saved;
      expect(classify(served)).toEqual(['algoglyph_graph_dijkstra: both certified and classified']);
    } finally {
      (UNCERTIFIED as Record<string, unknown>)['algoglyph_heapsort'] = saved;
      delete (UNCERTIFIED as Record<string, unknown>)['algoglyph_graph_dijkstra'];
    }
  });

  it('run the default seeds, or a declared smaller budget with its reason and at least a third of them', () => {
    const budget = (t: { seeds?: number; seedsReason?: string }) => (t.seeds === undefined ? []
      : [!Number.isInteger(t.seeds) || t.seeds < SEEDS / 3 || t.seeds >= SEEDS ? `seeds ${t.seeds} outside [${SEEDS / 3}, ${SEEDS})` : '',
        (t.seedsReason ?? '').trim() ? '' : 'seeds without a seedsReason'].filter(Boolean));
    expect(Object.entries(CERTIFIED).flatMap(([n, t]) => budget(t).map((m) => `${n}: ${m}`))).toEqual([]);
    // negative controls: a budget with no reason, a budget below a third, one not below the default
    expect(budget({ seeds: 100 })).toEqual(['seeds without a seedsReason']);
    expect(budget({ seeds: 99, seedsReason: 'slow' })).toEqual([`seeds 99 outside [${SEEDS / 3}, ${SEEDS})`]);
    expect(budget({ seeds: SEEDS, seedsReason: 'slow' })).toEqual([`seeds ${SEEDS} outside [${SEEDS / 3}, ${SEEDS})`]);
  });

  for (const [name, tool] of Object.entries(CERTIFIED)) {
    const seeds = tool.seeds ?? SEEDS;
    it(`${name}: ${seeds} seeded answers certified, predicted exactly, and every lie rejected`, () => {
      let answered = 0, certified = 0, predicted = 0, tried = 0, caught = 0;
      const failures: string[] = [];
      for (let seed = 1; seed <= seeds; seed++) {
        const req = tool.gen(seed);
        const r = lab.call(name, req);
        expect(r.isError, `seed ${seed}: ${r.text}`).toBe(false);
        const answer = JSON.parse(r.text);
        answered++;
        const v = tool.certify(req, answer);
        if (v.ok) certified++; else failures.push(`seed ${seed}: ${v.reasons.join('; ')}`);
        if (tool.predict(req, answer)) predicted++; else failures.push(`seed ${seed}: the documented strategy predicts otherwise`);
        for (const [kind, lie] of Object.entries(tool.mutants(answer, req))) {
          tried++;
          if (!tool.certify(req, lie).ok) caught++; else failures.push(`seed ${seed}: mutant "${kind}" passed the checker`);
        }
      }
      expect(failures.slice(0, 5)).toEqual([]);
      expect([certified, predicted]).toEqual([answered, answered]);
      expect(tried).toBeGreaterThanOrEqual(answered);
      expect(caught).toBe(tried);
    });
  }
});

describe('the checkers on the capabilities’ own examples', () => {
  it('certify the published answers and recover what they prove', () => {
    const sample = [
      { from: 'A', to: 'B', cost: 13 }, { from: 'A', to: 'C', cost: 2 }, { from: 'A', to: 'D', cost: 8 }, { from: 'C', to: 'D', cost: 3 },
      { from: 'C', to: 'E', cost: 9 }, { from: 'D', to: 'B', cost: 6 }, { from: 'D', to: 'E', cost: 1 }, { from: 'E', to: 'B', cost: 4 },
    ];
    const req = { input: { kind: 'graph', graph: { edges: sample } }, params: { start: 'A', target: 'B' } };
    const path = JSON.parse(lab.call('algoglyph_graph_dijkstra', req).text);
    expect([path.path, path.cost]).toEqual([['A', 'C', 'D', 'E', 'B'], 10]);
    expect(certifyShortestPath(req, path).ok).toBe(true);
    // a cheaper claim than the lower bound is refused, whatever its path
    expect(certifyShortestPath(req, { ...path, cost: 9 }).reasons).toContain('cost 9 is not the lower bound 10');

    const gcd = JSON.parse(lab.call('algoglyph_euclid-gcd', { a: 1071, b: 462 }).text);
    const v = certifyGcd({ a: 1071, b: 462 }, gcd);
    expect([v.ok, gcd.gcd, v.bezout]).toEqual([true, 21, [-3n, 7n]]);

    const cyc = { edges: [[0, 1], [1, 2], [2, 0], [2, 3]], vertices: 4 };
    const t = JSON.parse(lab.call('algoglyph_topological-sort', cyc).text);
    expect([t.acyclic, certifyTopologicalSort(cyc, t).ok]).toEqual([false, true]);
    expect(certifyTopologicalSort(cyc, { ...t, cycle: [0, 2] }).reasons).toContain('no edge 0 → 2');
  });
});

describe('A* with an estimate', () => {
  it('is asked with every kind of estimate, and the counters are predicted one by one where it is exact', () => {
    const kinds = { zero: 0, exact: 0, rounded: 0 };
    for (let seed = 1; seed <= SEEDS; seed++) {
      const req = randomAstar(seed);
      kinds[req.params.heuristic !== 'euclidean' ? 'zero' : estimateIsExact(req) ? 'exact' : 'rounded']++;
    }
    expect(Math.min(...Object.values(kinds))).toBeGreaterThan(SEEDS / 5);
  });

  it('holds the expansions between the vertices that must and those that may be expanded', () => {
    // S → M → G on a line, and a detour to X behind the start: f(X) = 1 + 3 > C* = 2
    const req = { input: { kind: 'graph', graph: { edges: [{ from: 'S', to: 'M', cost: 1 }, { from: 'M', to: 'G', cost: 1 }, { from: 'S', to: 'X', cost: 1 }],
      coordinates: { S: [0, 0], M: [1, 0], G: [2, 0], X: [-1, 0] } } }, params: { start: 'S', target: 'G', heuristic: 'euclidean' } };
    const a = JSON.parse(lab.call('algoglyph_graph_astar', req).text);
    expect([a.cost, a.expansions, certifyAstar(req, a).ok]).toEqual([2, 3, true]);
    expect(certifyAstar(req, { ...a, expansions: 4, pushed: 4 }).reasons).toEqual(['4 expansions, outside 1 to 3']);
    // what the request asked for, how it ended, and no more pushes than the start and the three edges give
    for (const [lie, why] of [[{ pushed: 5 }, '5 pushes, and the start with the edges out of reached vertices are 4'], [{ start: 'M' }, 'the start is M, not S'],
      [{ target: 'X' }, 'the target is X, not G'], [{ status: 'done' }, 'the status is done, not found']] as const) {
      expect(certifyAstar(req, { ...a, ...lie }).reasons).toEqual([why]);
    }
  });
});

describe('the import-free core', () => {
  it('imports nothing, so a browser page loads it as it is', () => {
    const core = readFileSync('scripts/lib/mcp-certificates-core.mjs', 'utf8');
    expect(core).not.toMatch(/^\s*import\b|\bimport\s*\(|\brequire\s*\(/m);
  });

  it('derives the sorting decisions from a manifest without changing its hand decisions', () => {
    const before = Object.keys(CORE_UNCERTIFIED).length;
    const derived = sortingCandidates([
      { id: 'algoglyph.new-sort', summary: 'Sort a list of integer keys by a strategy nobody wrote down.' },
      { id: 'algoglyph.heapsort', summary: 'Sort a list of integer keys with a heap.' },
      { id: 'algoglyph.graph.dijkstra', summary: 'Sort a list of integer keys, but it is certified.' },
      { id: 'algoglyph.something', summary: 'Search a sorted list.' },
    ]);
    expect(derived).toEqual({ 'algoglyph_new-sort': { status: 'candidate', certificate: SORT_CERTIFICATE } });
    expect(Object.keys(CORE_UNCERTIFIED).length).toBe(before);
  });
});

describe('the README', () => {
  it('names the certified tools and the candidates as the library counts them', () => {
    const readme = readFileSync('README.md', 'utf8');
    for (const t of Object.keys(CERTIFIED)) expect(readme).toContain(`\`${t}\``);
    const candidates = Object.values(UNCERTIFIED).filter((u) => u.status === 'candidate').length;
    expect(readme).toContain(`on every commit; ${candidates} more tools have a certificate named`);
    expect(readme).toContain('(.ai/repo/rules/project/mcp-answers-certified.v1.md)');
  });
});

describe('portable seeded generators', () => {
  // `xs.sort(() => r() - 0.5)` orders differently in Node's V8 and Chromium's (132 of 500 graphs,
  // 2026-12-09): a seeded input must not depend on the engine that rebuilds it.
  const RANDOM_COMPARATOR = /\.sort\(\s*\(\s*\)\s*=>/;

  it('shuffle is Fisher-Yates, pinned for one seed', () => {
    expect(shuffle([...Array(10).keys()], rng(1))).toEqual([7, 8, 3, 2, 1, 5, 9, 4, 0, 6]);
  });

  it('no source orders with a comparator that ignores its arguments', () => {
    expect(RANDOM_COMPARATOR.test('perm.sort(() => r() - 0.5)')).toBe(true); // the pattern catches the bug
    expect(RANDOM_COMPARATOR.test('keys.sort((a, b) => a - b)')).toBe(false);
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of readdirSync(dir)) {
        const p = join(dir, f);
        if (statSync(p).isDirectory()) { if (!/^(node_modules|wasm|vendor)$/.test(f)) walk(p); }
        else if (/\.(m?[jt]s|tsx?)$/.test(f)) files.push(p);
      }
    };
    for (const d of ['src', 'scripts', 'test', 'examples']) walk(d);
    const hits = files.filter((p) => RANDOM_COMPARATOR.test(readFileSync(p, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/RANDOM_COMPARATOR\.test\('[^']*'\)/g, '')));
    expect(hits).toEqual([]);
  });
});
