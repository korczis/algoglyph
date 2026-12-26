// The ownership-cycles entries of the contract registries (ADR 0032): the independent judge of
// algorithms/ownership-cycles/algorithm.rhai. Whether a cycle exists is decided by a flood from every
// company, asking if it comes back; the documented search is walked by recursion only to judge its
// trace. It never calls the package's check(). Discovered by src/contract/modules.generated.mjs.
import { graphError, incidence, once, same } from './_graph-search.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds of the package's graph (meta().params). */
const LIMITS = { maxVertices: 240, maxEdges: 2400 };

/** Whether some company owns itself through a chain of holdings. */
export function ownsItself(input) {
  const at = incidence(input, true);
  return at.some((_, s) => {
    const met = new Set();
    // an array read while it grows: a flood in rings
    const ring = [s];
    for (const u of ring) for (const [, v] of at[u]) if (!met.has(v)) { met.add(v); ring.push(v); }
    return met.has(s);
  });
}

/** The documented search by recursion: the rows of its trace and the cycles it closes. */
export const searchOf = once((input) => {
  const at = incidence(input, true), colour = at.map(() => 'white'), path = [], steps = [], cycles = [], edges = [];
  const enter = (u, by) => {
    colour[u] = 'grey';
    path.push([u, by]);
    for (const [e, v] of at[u]) {
      steps.push({ holding: e, from: u, to: v, colour: colour[v] });
      if (colour[v] === 'white') enter(v, e);
      else if (colour[v] === 'grey') {
        const ring = path.slice(path.findIndex(([x]) => x === v));
        cycles.push(ring.map(([x]) => x));
        edges.push([...ring.slice(1).map(([, y]) => y), e]);
      }
    }
    path.pop();
    colour[u] = 'black';
  };
  for (let v = 0; v < at.length; v++) if (colour[v] === 'white') enter(v, -1);
  return { steps, cycles, edges };
});

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { holding: { holding: 'integer', from: 'integer', to: 'integer', colour: ['white', 'grey', 'black'] } };

export const VALIDATORS = {
  'holdings-between-companies': {
    title: '1 to 240 companies and at most 2,400 holdings between them, each with or without a share',
    check: (input) => graphError(input, LIMITS),
  },
};

const text = (v) => JSON.stringify(v);

export const PROPERTIES = {
  'verdict-by-reachability': {
    title: 'acyclic is said exactly when no company reaches itself through holdings, and a cycle is listed otherwise',
    check(input, out) {
      const cyclic = ownsItself(input);
      if (out.acyclic !== !cyclic) return `acyclic is ${out.acyclic}, but ${cyclic ? 'a' : 'no'} company owns itself through others`;
      return out.cycles.length > 0 === cyclic && out.count === out.cycles.length ? null : `${out.cycles.length} cycles are listed and ${out.count} counted`;
    },
  },
  'cycles-are-closed-walks': {
    title: 'every cycle runs along its own holdings through different companies back to its first, and on_cycle lists these companies',
    check(input, out) {
      for (const [k, c] of out.cycles.entries()) {
        const es = out.edges[k];
        if (!c.length || new Set(c).size !== c.length || es?.length !== c.length) return `cycle ${k + 1} is ${text(c)} along ${text(es)}`;
        const off = c.findIndex((u, i) => input.edges[es[i]]?.[0] !== u || input.edges[es[i]][1] !== c[(i + 1) % c.length]);
        if (off >= 0) return `cycle ${k + 1}: holding ${es[off]} does not lead from ${c[off]} to ${c[(off + 1) % c.length]}`;
      }
      const on = [...new Set(out.cycles.flat())].sort((a, b) => a - b);
      return same(out.on_cycle, on) ? null : `on_cycle is ${text(out.on_cycle)}, the cycles pass ${text(on)}`;
    },
  },
  'holdings-trace-replays': {
    title: 'the rows are the holdings as a depth-first search examines them, and every grey one closes the next cycle',
    check(input, out) {
      const want = searchOf(input);
      if (out.scans !== input.edges.length || out.steps?.length !== want.steps.length) return `${out.steps?.length ?? 'no'} rows and ${out.scans} scans for ${input.edges.length} holdings`;
      const i = want.steps.findIndex((s, k) => Object.entries(s).some(([f, v]) => out.steps[k]?.[f] !== v));
      if (i >= 0) return `row ${i + 1} is ${text(out.steps[i])}, the replay ${text(want.steps[i])}`;
      return same([out.cycles, out.edges], [want.cycles, want.edges]) ? null : `the cycles are ${text(out.cycles)}, the grey rows close ${text(want.cycles)}`;
    },
  },
};

export const expected = (input) => ({ acyclic: !ownsItself(input), cycles: searchOf(input).cycles });

export const ORACLES = {
  'ownership-cycles-reference': {
    title: 'a flood from every company for the verdict and a recursive walk for the trace, written apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = graphError(c?.input, LIMITS);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input);
      return same([c.expect?.acyclic, c.expect?.cycles], [want.acyclic, want.cycles]) ? null : `expects ${text(c.expect)}, the reference gives ${text(want)}`;
    },
    matchesCase: (c, out) => (same([out.acyclic, out.cycles], [c.expect.acyclic, c.expect.cycles]) ? null : `the answer is ${text({ acyclic: out.acyclic, cycles: out.cycles })}, expected ${text(c.expect)}`),
    contradict: (c) => ({ ...c, expect: { ...c.expect, acyclic: !c.expect.acyclic } }),
  },
};

export const ADAPTERS = {
  'holdings-examined': {
    title: 'one holding examined per frame: its owner, the company it leads to, and the colour found there',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'holding', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, holding: s.holding, from: s.from, to: s.to, colour: s.colour };
      });
    },
  },
};
