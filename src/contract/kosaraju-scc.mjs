// The kosaraju-scc entries of the contract registries (ADR 0032): the independent judge of
// algorithms/kosaraju-scc/algorithm.rhai. The components are judged by mutual reachability, found by a
// breadth-first search from every vertex (scripts/lib/mcp-certificates-core.mjs, imported, never
// copied); the order and the trace are held to the two documented searches, walked here again with the
// first by recursion. It never calls the package's check(). Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { certifyStrongComponents } from '../../scripts/lib/mcp-certificates-core.mjs';
import { judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError } from './_weighted-graph.mjs';
import { VALIDATORS as DIGRAPH } from './topological-sort.mjs';

const requestError = DIGRAPH['digraph-in-range'].check;

/** The two documented searches: against the edges by recursion, then along them from the last finished. */
export const searches = once(({ vertices: n, edges }) => {
  const near = (from, to) => { const list = Array.from({ length: n }, () => []); for (const e of edges) list[e[from]].push(e[to]); return list; };
  const along = near(0, 1), against = near(1, 0), met = new Set(), finished = [];
  const visit = (v) => { met.add(v); for (const w of against[v]) if (!met.has(w)) visit(w); finished.push(v); };
  for (let v = 0; v < n; v++) if (!met.has(v)) visit(v);
  const component = new Array(n).fill(-1), taken = [];
  let count = 0;
  for (const root of finished.toReversed()) {
    if (component[root] >= 0) continue;
    component[root] = count;
    for (const waiting = [root]; waiting.length;) {
      const u = waiting.pop();
      taken.push({ pass: 'along', vertex: u, component: count });
      for (const w of along[u].filter((x) => component[x] < 0)) if (component[w] < 0) { component[w] = count; waiting.push(w); }
    }
    count++;
  }
  const components = Array.from({ length: count }, (_, c) => component.flatMap((x, v) => (x === c ? [v] : [])));
  return { finished, component, components, rows: [...finished.map((v) => ({ pass: 'against', vertex: v, component: -1 })), ...taken] };
});

export const VALIDATORS = {
  'edges-among-the-vertices': { title: 'a directed graph of at most 300 vertices and 3,000 edges between them', check: (input) => requestError(input) },
};

/** The components that hold a cycle, which the certificate asks for and this package does not report. */
const cyclicOf = (input, components) => components.flatMap((c, i) => (c.length > 1 || input.edges.some(([u, v]) => u === v && u === c[0]) ? [i] : []));

export const PROPERTIES = {
  'two-share-a-component-when-mutual': {
    title: 'two vertices share a component exactly when a breadth-first search from each reaches the other; the lists, the count and the largest say the same',
    check(input, out) {
      const v = certifyStrongComponents(input, { ...out, cyclic: cyclicOf(input, out.components ?? []) });
      return v.ok ? null : v.reasons.join('; ');
    },
  },
  'found-in-sink-order': {
    title: 'no edge leads into a component found later',
    check(input, out) {
      const c = out.component ?? [], bad = input.edges.find(([u, v]) => !(c[v] <= c[u]));
      return bad ? `edge ${bad.join(' → ')} leads from component ${c[bad[0]]} into component ${c[bad[1]]}, found later` : null;
    },
  },
  'two-searches-replay': {
    title: 'the vertices are finished against the edges and then taken along them in the documented order, and every edge is looked at twice',
    check(input, out) {
      const { rows, finished, component } = searches(input);
      return rowsError(out.steps, rows) ?? fieldError(out, { finished, component, vertices: input.vertices, edge_checks: 2 * input.edges.length });
    },
  },
};

export const expected = (input) => { const { finished, components } = searches(input); return { finished, components }; };

const EVENTS = { vertex: { pass: ['against', 'along'], vertex: 'integer', component: 'integer' } };

export const ORACLES = {
  'kosaraju-scc-reference': {
    title: 'a breadth-first search from every vertex for the components, and the two documented searches walked again',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const bad = fieldError(c.expect, expected(c.input));
      if (bad) return `the expectation differs from the reference: ${bad}`;
      const { components, component } = searches(c.input);
      const v = certifyStrongComponents(c.input, { component, components, count: components.length, largest: Math.max(...components.map((x) => x.length)), cyclic: cyclicOf(c.input, components) });
      return v.ok ? null : `the components are refused: ${v.reasons.join('; ')}`;
    },
    matchesCase: (c, out) => fieldError(out, c.expect),
    contradict: (c) => ({ ...c, expect: { ...c.expect, finished: [...c.expect.finished, c.input.vertices] } }),
  },
};

export const ADAPTERS = {
  'finish-then-collect': rowsAdapter('one vertex per frame: finished in the search against the edges, then taken with its component in the search along them', EVENTS),
};
