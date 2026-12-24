// The direction-optimizing-bfs entries of the contract registries (ADR 0032): the independent judge
// of algorithms/direction-optimizing-bfs/algorithm.rhai. Distances come from relaxation, never from
// a search (scripts/lib/mcp-certificates-core.mjs, imported, never copied); the side each level is
// found from, its cost and the trace are read off those distances by the documented rule.
// algorithms/direction-optimizing-bfs/algorithm.lean proves that distances and parents that fit
// every link are the shortest, and that both sides find the same level, for its model.
// Discovered by modules.generated.mjs.
import { hopsByRelaxation, predictDirectionBfs } from '../../scripts/lib/mcp-certificates-core.mjs';
import { eventError, judgeWith } from './_judge.mjs';

/** The package's own bounds (`fn meta()`). */
export const MAX_VERTICES = 4096;
export const MAX_LINKS = 200000;
/** The runtime's bound on any list of a request (MAX_ITEMS in algoglyph-runtime), so on one vertex's links. */
export const MAX_FROM_ONE = 65536;
export const MAX_WEIGHT = 1000000;

/** The declared types of the events the package emits in `events`. */
export const EVENTS = {
  reach: { vertex: 'integer', distance: 'integer', parent: 'integer' },
  level: { level: 'integer', direction: ['down', 'up'], frontier: 'integer', examined: 'integer', found: 'integer' },
};

const between = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;

export const VALIDATORS = {
  'links-in-range': {
    title: `links is 1 to ${MAX_VERTICES} lists of vertices, at most ${MAX_FROM_ONE} links from one and ${MAX_LINKS} in all; source is a vertex; alpha is an integer 0..${MAX_WEIGHT} and beta 1..${MAX_WEIGHT}`,
    check(input) {
      const links = input?.links;
      if (!Array.isArray(links) || !between(links.length, 1, MAX_VERTICES)) return `links must be a list of 1 to ${MAX_VERTICES} lists, one per vertex`;
      const last = links.length - 1;
      const bad = links.findIndex((to) => !Array.isArray(to) || !to.every((v) => between(v, 0, last)));
      if (bad >= 0) return `the links of vertex ${bad} must be a list of vertices, 0 to ${last}`;
      const long = links.findIndex((to) => to.length > MAX_FROM_ONE);
      if (long >= 0) return `at most ${MAX_FROM_ONE} links from one vertex, and vertex ${long} has ${links[long].length}`;
      if (links.reduce((s, to) => s + to.length, 0) > MAX_LINKS) return `at most ${MAX_LINKS} links in all`;
      if (!between(input.source, 0, last)) return `source must be a vertex, 0 to ${last}`;
      if (!between(input.alpha, 0, MAX_WEIGHT)) return `alpha must be an integer from 0 to ${MAX_WEIGHT}`;
      return between(input.beta, 1, MAX_WEIGHT) ? null : `beta must be an integer from 1 to ${MAX_WEIGHT}`;
    },
  },
};

// in the declared order (the script's own maps come back with their keys sorted), then any field the
// event does not declare; as JSON, so the text "1" is not the number 1
const fields = (e) => [...new Set([...Object.keys(EVENTS[e.event] ?? {}), ...Object.keys(e).filter((k) => k !== 'event')])];
const show = (e) => (e ? `${e.event} (${fields(e).map((k) => `${k} ${JSON.stringify(e[k])}`).join(', ')})` : 'nothing');
const firstApart = (got, want) => Array.from({ length: Math.max(got.length, want.length) }, (_, i) => i).find((i) => show(got[i]) !== show(want[i]));
const eventsOf = (out) => (Array.isArray(out.events) ? out.events : null);

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'fewest-links': {
    title: 'distance is the fewest links from the source to each vertex, found by relaxing every link until none can be lowered; -1 where no links lead',
    check(input, out) {
      const want = hopsByRelaxation(input);
      if (!Array.isArray(out.distance) || out.distance.length !== want.length) return `distance holds ${out.distance?.length} entries, the graph ${want.length} vertices`;
      const v = want.findIndex((d, w) => out.distance[w] !== d);
      return v < 0 ? null : `distance[${v}] = ${out.distance[v]}; relaxation gives ${want[v]}`;
    },
  },
  'parent-one-link-nearer': {
    title: 'each reached vertex other than the source names a parent that links to it and is one link nearer; the source and what it does not reach name none',
    check(input, out) {
      const d = hopsByRelaxation(input);
      const v = d.findIndex((x, w) => { const p = out.parent?.[w]; return x <= 0 ? p !== -1 : !(input.links[p]?.includes(w) && d[p] === x - 1); });
      return v < 0 ? null : `parent[${v}] = ${out.parent?.[v]} is not ${d[v] <= 0 ? '-1' : `a vertex at ${d[v] - 1} that links to ${v}`}`;
    },
  },
  'side-by-the-rule': {
    title: 'every level is found from the side the rule names, from the frontier\'s size, its links, the links into vertices not yet reached, alpha and beta',
    check(input, out) {
      const want = predictDirectionBfs(input).levels, got = eventsOf(out)?.filter((e) => e?.event === 'level');
      if (!got) return 'the output has no events';
      const k = want.findIndex((l, i) => got[i]?.direction !== l.direction);
      return k < 0 ? null : `level ${k} is found ${got[k]?.direction ?? 'from no side'}, the rule says ${want[k].direction}`;
    },
  },
  'link-counts-recount': {
    title: 'vertices, edges, source, vertices reached, the farthest distance, the links examined, the links a plain search examines and the bottom-up levels equal an independent count',
    check(input, out) {
      const r = predictDirectionBfs(input);
      const want = {
        vertices: input.links.length, edges: input.links.reduce((s, to) => s + to.length, 0), source: input.source, reachable: r.reachable,
        farthest: r.farthest, edges_examined: r.examined, top_down_edges: r.plain, bottom_up_levels: r.ups,
      };
      const bad = Object.keys(want).find((k) => out[k] !== want[k]);
      return bad ? `${bad} = ${out[bad]}, the count is ${want[bad]}` : null;
    },
  },
  'level-trace-replays': {
    title: 'the events are the run step by step: each vertex when it is reached, in the order its level meets it, then the level with its side and cost; and the parents are those the events name',
    check(input, out) {
      const want = predictDirectionBfs(input), got = eventsOf(out);
      if (!got) return 'the output has no events';
      const at = firstApart(got, want.events);
      if (at !== undefined) return `event ${at + 1} is ${show(got[at])}; the run does ${show(want.events[at])}`;
      const v = want.parent.findIndex((p, w) => out.parent?.[w] !== p);
      return v < 0 ? null : `parent[${v}] = ${out.parent?.[v]}, its event names ${want.parent[v]}`;
    },
  },
};

/** An expectation that is wrong whatever the graph: one more vertex reached than the graph has. */
const opposite = (c) => ({ ...c, expect: { ...c.expect, reachable: c.input.links.length + 1 } });

const CASE_KEYS = ['distance', 'reachable', 'edges_examined', 'top_down_edges', 'bottom_up_levels'];

/** null when a case's expectation is what relaxation and the documented rule give. */
function expectationError({ input, expect }) {
  const r = predictDirectionBfs(input);
  const truth = { distance: r.distance, reachable: r.reachable, edges_examined: r.examined, top_down_edges: r.plain, bottom_up_levels: r.ups };
  const bad = CASE_KEYS.find((k) => `${expect[k]}` !== `${truth[k]}`);
  return bad ? `${bad} is ${JSON.stringify(expect[bad])}, the definitions give ${JSON.stringify(truth[bad])}` : null;
}

export const ORACLES = {
  'hops-by-relaxation': {
    title: 'distances by relaxing every link until none can be lowered, and each level\'s side, cost and vertices read off them by the documented rule',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what the definitions give and its opposite would be refused. */
    caseError(c) {
      if (VALIDATORS['links-in-range'].check(c?.input)) return 'the case input breaks a precondition';
      if (!c.expect || !CASE_KEYS.every((k) => k in c.expect)) return `the case must expect ${CASE_KEYS.join(', ')}`;
      const bad = expectationError(c);
      if (bad) return `expects ${bad}`;
      return expectationError(opposite(c)) ? null : 'the opposite answer would be accepted too, so the case shows nothing';
    },
    matchesCase(c, out) {
      const bad = Object.keys(c.expect).find((k) => `${out[k]}` !== `${c.expect[k]}`);
      return bad ? `${bad} is ${JSON.stringify(out[bad])}, expected ${JSON.stringify(c.expect[bad])}` : null;
    },
    contradict: opposite,
  },
};

export const ADAPTERS = {
  'level-events': {
    title: 'one step of the search per frame: a vertex reached, or a level finished with its side and cost',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((e, i) => {
        const bad = eventError(EVENTS, e?.event, e, `trace event ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, ...e };
      });
    },
  },
};
