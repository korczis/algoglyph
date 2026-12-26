// The kahn-waves entries of the contract registries (ADR 0032): the independent judge of
// algorithms/kahn-waves/algorithm.rhai. A wave is judged by what it means, the longest chain of
// dependencies that ends at the vertex, found by relaxing every edge until nothing grows
// (scripts/lib/mcp-certificates-core.mjs, imported, never copied), a different method from the
// package's counts of incoming edges. The answer is the only right one but for the cycle it names, so
// that, the edges examined and the trace are held to the documented rounds, walked here again by
// asking each round which vertices nothing holds back. algorithm.lean proves why the package's own
// check is enough. The precondition `digraph-in-range` is topological-sort's.
import { certifyWaves, longestChains } from '../../scripts/lib/mcp-certificates-core.mjs';
import { eventError, judgeWith } from './_judge.mjs';
import { VALIDATORS as DIGRAPH } from './topological-sort.mjs';

/** The declared types of the events: a vertex freed into a wave, a vertex taken in its wave. */
const ROW = { vertex: 'integer', wave: 'integer' };
export const EVENTS = { free: ROW, take: ROW };

const show = (e) => (e ? `${e.event} ${e.vertex} in wave ${e.wave}` : 'nothing');

/** The documented rounds: each takes, in increasing order, every vertex whose dependencies are all taken; a vertex is freed by the last of its edges. */
export function documentedWaves({ vertices: n, edges }) {
  const taken = new Set(), events = [], ids = [...Array(n).keys()];
  let current = ids.filter((v) => !edges.some(([, to]) => to === v)), examined = 0;
  for (const v of current) events.push({ vertex: v, event: 'free', wave: 0 });
  for (let wave = 0; current.length; wave++) {
    const freed = new Set();
    for (const u of current) {
      events.push({ vertex: u, event: 'take', wave });
      taken.add(u);
      const after = edges.filter(([from]) => from === u).map(([, to]) => to);
      examined += after.length;
      // a repeated edge frees its end by its last copy
      after.forEach((v, i) => {
        if (after.lastIndexOf(v) !== i || edges.some(([from, to]) => to === v && !taken.has(from))) return;
        freed.add(v);
        events.push({ vertex: v, event: 'free', wave: wave + 1 });
      });
    }
    current = [...freed].sort((a, b) => a - b);
  }
  return { events, examined, left: ids.filter((v) => !taken.has(v)) };
}

/** The documented cycle: back from the smallest vertex left, each time along the first edge from another one left, until one comes round. */
export function documentedCycle({ edges }, left) {
  if (!left.length) return [];
  const walk = [];
  let v = left[0];
  while (!walk.includes(v)) { walk.push(v); v = edges.find(([from, to]) => to === v && left.includes(from))[0]; }
  return [v, ...walk.slice(walk.indexOf(v) + 1).reverse()];
}

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'wave-is-the-longest-chain': {
    title: 'each vertex\'s wave is the number of edges on the longest chain of dependencies that ends at it, found by relaxing every edge; what a cycle holds back is left, and the cycle named is one of the graph\'s own',
    check(input, out) {
      const v = certifyWaves(input, out);
      return v.ok ? null : v.reasons.join('; ');
    },
  },
  'nothing-waits-in-its-wave': {
    title: 'every edge into a taken vertex comes from an earlier wave, and every vertex past the first wave has an edge from the wave just before',
    check(input, out) {
      const w = out.wave ?? [];
      const bad = input.edges.find(([u, v]) => w[v] !== -1 && !(w[u] >= 0 && w[u] < w[v]));
      if (bad) return `edge ${bad.join(' → ')} leads from wave ${w[bad[0]]} into wave ${w[bad[1]]}`;
      const early = new Set(input.edges.filter(([u, v]) => w[u] === w[v] - 1).map(([, v]) => v));
      const idle = [...Array(input.vertices).keys()].find((v) => !(w[v] === -1 || w[v] === 0 || early.has(v)));
      return idle === undefined ? null : `vertex ${idle} is in wave ${w[idle]}, and nothing in the wave before leads to it`;
    },
  },
  'cycle-matches-documented-walk': {
    title: 'of the cycles there may be, the one the documented walk back finds; the counts of vertices, edges and edges examined equal an independent count',
    check(input, out) {
      const d = documentedWaves(input), cycle = documentedCycle(input, d.left);
      if (`${out.cycle}` !== `${cycle}`) return `cycle is [${out.cycle}], the documented walk finds [${cycle}]`;
      const want = { vertices: input.vertices, edges: input.edges.length, edges_examined: d.examined };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} = ${out[bad]}, the count is ${want[bad]}` : null;
    },
  },
  'wave-trace-replays': {
    title: 'the events are the documented rounds on this graph, step by step: each vertex freed by its last incoming edge and taken in its wave',
    check(input, out) {
      const want = documentedWaves(input).events, got = out.events;
      if (!Array.isArray(got)) return 'the output has no events';
      const at = Array.from({ length: Math.max(want.length, got.length) }, (_, i) => i).find((i) => show(got[i]) !== show(want[i]));
      return at === undefined ? null : `event ${at + 1} is ${show(got[at])}; the documented rounds do ${show(want[at])}`;
    },
  },
};

/** The full answer a case's expected waves stand for, so the properties can judge it. */
function answerOf({ input, expect: { waves, left, cycle } }) {
  const wave = new Array(input.vertices).fill(-1);
  waves.forEach((w, i) => w.forEach((v) => { wave[v] = i; }));
  return { wave, waves, left, cycle, count: waves.length, widest: Math.max(0, ...waves.map((w) => w.length)), removed: waves.flat().length, acyclic: !left.length };
}

/** The case with another verdict expected: everything at once, or, when that is the truth, everything held back. */
const opposite = (c) => {
  const all = [...Array(c.input.vertices).keys()], once = c.expect.waves.length === 1 && !c.expect.left.length;
  return { ...c, expect: { ...c.expect, waves: once ? [] : [all], left: once ? all : [], cycle: once ? [0] : [] } };
};

export const ORACLES = {
  'longest-dependency-chain': {
    title: 'the longest chain that ends at each vertex, by relaxing every edge until nothing grows, and the documented rounds walked again for the cycle, the counts and the trace',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects a certified answer and its opposite would be refused, else why not. */
    caseError(c) {
      if (DIGRAPH['digraph-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      if (!['waves', 'left', 'cycle'].every((k) => Array.isArray(c.expect?.[k]))) return 'the case must expect waves, left and cycle';
      const v = certifyWaves(c.input, answerOf(c)), d = documentedWaves(c.input), cycle = documentedCycle(c.input, d.left);
      if (!v.ok) return `the expected waves are refused: ${v.reasons.join('; ')}`;
      if (`${c.expect.cycle}` !== `${cycle}`) return `the documented walk finds the cycle [${cycle}]`;
      if (certifyWaves(c.input, answerOf(opposite(c))).ok) return 'the opposite answer would be accepted too, so the case shows nothing';
      return c.expect.edges_examined === d.examined ? null : `the documented rounds examine ${d.examined} edges`;
    },
    matchesCase(c, out) {
      const bad = Object.keys(c.expect).find((k) => JSON.stringify(out[k]) !== JSON.stringify(c.expect[k]));
      return bad ? `${bad} is ${JSON.stringify(out[bad])}, expected ${JSON.stringify(c.expect[bad])}` : null;
    },
    contradict: opposite,
  },
};

/** Trace adapters: one frame per event the script emitted, numbered by its position; never a step invented. */
export const ADAPTERS = {
  'wave-events': {
    title: 'one event per frame: a vertex freed when its last incoming edge is gone, or a vertex taken in its wave',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((e, i) => {
        const bad = eventError(EVENTS, e?.event, e, `trace event ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, event: e.event, vertex: e.vertex, wave: e.wave };
      });
    },
  },
};

export { longestChains };
