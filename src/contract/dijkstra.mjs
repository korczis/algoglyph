// The Algorithm Contract registry entries of Dijkstra's algorithm (ADR 0031, convention
// src/contract/<id>.mjs): validators, properties, the oracle and the trace adapter its catalogue
// entry names. The judge is outside the editable algorithm.rhai: the optimality certificate is the
// LP-dual potentials check of scripts/lib/mcp-certificates-core.mjs (imported, never copied), the
// counters are predicted by that module's re-implementation of the documented strategy, and the
// trace is replayed here against the graph with a sorted frontier, not a heap. Plain ES, shared
// by Node and the browser.
import { bellmanFord, certifyShortestPath, predictDijkstra } from '../../scripts/lib/mcp-certificates-core.mjs';

/** Largest edge list the preconditions accept (the package's own `max_items`). */
export const MAX_EDGES = 2000;
/** Largest edge cost the preconditions accept (the package refuses a dearer one). */
export const MAX_COST = 1_000_000_000;
/** The kinds of the typed trace envelope `{ step, kind, payload }`. */
export const EVENT_KINDS = ['frontier', 'visit', 'relaxation'];

const isName = (v) => typeof v === 'string' && v.length > 0;
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** The request the certificate module reads (algoglyph.graph.dijkstra's shape) from the package's. */
export const certificateRequest = (input) => ({
  input: { kind: 'graph', graph: { edges: input.edges } },
  params: { start: input.start, target: input.target },
});

/** Validators: a precondition on the request; null when it holds, else what is wrong. */
export const VALIDATORS = {
  'weighted-digraph': {
    title: `edges is a list of 1 to ${MAX_EDGES} edges { from, to, cost }; start and target are names`,
    check(input) {
      const es = input?.edges;
      if (!Array.isArray(es)) return 'edges must be a list';
      if (es.length === 0) return 'a graph needs at least one edge';
      if (es.length > MAX_EDGES) return `edges has ${es.length} items, at most ${MAX_EDGES}`;
      for (let i = 0; i < es.length; i++) {
        const e = es[i];
        if (!isName(e?.from) || !isName(e?.to)) return `edge ${i + 1}: from and to must be non-empty names`;
        if (!isNum(e.cost)) return `edge ${i + 1}: cost must be a finite number`;
      }
      if (!isName(input.start)) return 'start must be a non-empty name';
      if (!isName(input.target)) return 'target must be a non-empty name';
      return null;
    },
  },
  'non-negative-costs': {
    title: `every cost lies in 0 to ${MAX_COST}`,
    check(input) {
      const es = Array.isArray(input?.edges) ? input.edges : [];
      for (let i = 0; i < es.length; i++) {
        const c = es[i]?.cost;
        if (typeof c === 'number' && c < 0) return `edge ${i + 1} costs ${c}: a negative cost breaks the greedy argument (use Bellman-Ford)`;
        if (typeof c === 'number' && c > MAX_COST) return `edge ${i + 1} costs ${c}, at most ${MAX_COST}`;
      }
      return null;
    },
  },
  'endpoints-are-vertices': {
    title: 'start and target are each an end of some edge',
    check(input) {
      const es = Array.isArray(input?.edges) ? input.edges : [];
      const vs = new Set(es.flatMap((e) => [e?.from, e?.to]));
      if (!vs.has(input?.start)) return `the graph has no vertex ${JSON.stringify(input?.start)}`;
      if (!vs.has(input?.target)) return `the graph has no vertex ${JSON.stringify(input?.target)}`;
      return null;
    },
  },
};

/**
 * Replay the trace against the graph: the frontier is a list kept sorted by (cost, push order), so
 * every pop must be its least entry; a visit settles a vertex not settled before at the cost the
 * replay holds; the relaxations after a visit are the settled vertex's edges in input order, each
 * priced and judged as the replay prices it; a push follows its improving relaxation. Null when
 * the trace is such a run and agrees with the output, else the first disagreement.
 */
export function replayError(input, out) {
  const ev = out?.events;
  if (!Array.isArray(ev)) return 'the output has no events';
  const adj = new Map();
  for (const e of input.edges) { if (!adj.has(e.from)) adj.set(e.from, []); adj.get(e.from).push(e); }
  const dist = new Map();
  const done = new Set();
  const frontier = [];
  const visits = [];
  let seq = 0;
  let pushes = 0;
  let stale = 0;
  let pending = [];
  let current = null;
  let owed = null;
  const at = (i) => `event ${i + 1}`;
  for (let i = 0; i < ev.length; i++) {
    const x = ev[i];
    const p = x?.payload ?? {};
    if (x?.step !== i + 1) return `${at(i)} has step ${x?.step}`;
    if (owed && !(x.kind === 'frontier' && p.op === 'push')) return `${at(i)}: the improving relaxation to ${owed.to} is not followed by its push`;
    if (x.kind === 'frontier' && p.op === 'push') {
      if (i === 0) {
        if (p.vertex !== input.start || p.cost !== 0) return `${at(i)}: the first push must be the start at 0`;
        dist.set(input.start, 0);
      } else if (!owed || owed.to !== p.vertex || owed.via !== p.cost) return `${at(i)}: a push of ${p.vertex} at ${p.cost} that no improving relaxation asked for`;
      owed = null;
      frontier.push({ cost: p.cost, seq: seq++, vertex: p.vertex });
      frontier.sort((a, b) => a.cost - b.cost || a.seq - b.seq);
      pushes++;
    } else if (x.kind === 'frontier' && p.op === 'stale' || x.kind === 'visit') {
      if (pending.length) return `${at(i)}: ${current} still had ${pending.length} edge(s) to relax`;
      const least = frontier.shift();
      if (!least) return `${at(i)}: a pop from an empty frontier`;
      if (least.vertex !== p.vertex || least.cost !== p.cost) return `${at(i)} pops ${p.vertex} at ${p.cost}, the least entry is ${least.vertex} at ${least.cost}`;
      const isStale = done.has(p.vertex) || p.cost > dist.get(p.vertex);
      if (x.kind === 'visit') {
        if (isStale) return `${at(i)} settles ${p.vertex} at ${p.cost}, a stale entry`;
        done.add(p.vertex);
        visits.push({ vertex: p.vertex, cost: p.cost });
        current = p.vertex;
        pending = p.vertex === input.target ? [] : [...(adj.get(p.vertex) ?? [])];
        if (p.vertex === input.target && i !== ev.length - 1) return `${at(i)} settles the target, but the trace goes on`;
      } else {
        if (!isStale) return `${at(i)} drops ${p.vertex} at ${p.cost} as stale, but it is the live entry`;
        stale++;
      }
    } else if (x.kind === 'relaxation') {
      const e = pending.shift();
      if (!e) return `${at(i)}: a relaxation with no edge left to relax`;
      if (p.from !== current || p.to !== e.to || p.cost !== e.cost) return `${at(i)} relaxes ${p.from} → ${p.to} (${p.cost}), the next edge is ${e.from} → ${e.to} (${e.cost})`;
      const via = dist.get(current) + e.cost;
      const before = dist.has(e.to) ? dist.get(e.to) : null;
      if (p.via !== via) return `${at(i)}: via ${p.via}, the replay has ${via}`;
      if ((p.before ?? null) !== before) return `${at(i)}: before ${p.before}, the replay has ${before}`;
      const improved = before === null || via < before;
      if (p.improved !== improved) return `${at(i)}: improved = ${p.improved}, ${via} against ${before} says ${improved}`;
      if (improved) { dist.set(e.to, via); owed = { to: e.to, via }; }
    } else return `${at(i)} has kind ${JSON.stringify(x?.kind)}${x?.kind === 'frontier' ? ` op ${JSON.stringify(p.op)}` : ''}`;
    if (p.size !== undefined && p.size !== frontier.length) return `${at(i)}: frontier size ${p.size}, the replay has ${frontier.length}`;
  }
  if (owed) return 'the trace ends before the push its last relaxation owes';
  if (pending.length) return `the trace ends with ${pending.length} edge(s) of ${current} unrelaxed`;
  const found = done.has(input.target);
  if (!found && frontier.length) return `the trace ends with ${frontier.length} entries on the frontier and the target unsettled`;
  if (found !== (out.status === 'found')) return `the trace ${found ? 'settles' : 'never settles'} the target, the output says ${out.status}`;
  if (visits.length !== out.expansions) return `${visits.length} visits in the trace, expansions = ${out.expansions}`;
  if (pushes !== out.pushed) return `${pushes} pushes in the trace, pushed = ${out.pushed}`;
  if (stale !== out.stale_skipped) return `${stale} stale pops in the trace, stale_skipped = ${out.stale_skipped}`;
  if (!Array.isArray(out.settled) || out.settled.length !== visits.length || out.settled.some((s, k) => s?.vertex !== visits[k].vertex || s?.cost !== visits[k].cost)) return 'settled is not the visits of the trace, in order';
  return null;
}

/** Properties of an output: null when it holds, else the violated invariant in words. */
export const PROPERTIES = {
  'certified-by-potentials': {
    title: 'the LP-dual certificate accepts it: a real path whose cost is the Bellman-Ford lower bound, or no path when the bound is infinite',
    check(input, out) {
      const v = certifyShortestPath(certificateRequest(input), out);
      return v.ok ? null : v.reasons.join('; ');
    },
  },
  'counters-match-strategy': {
    title: 'expansions, pushed and stale_skipped are those of the documented strategy (binary heap, lazy deletion, ties in push order)',
    check(input, out) {
      const p = predictDijkstra(certificateRequest(input));
      const bad = ['expansions', 'pushed', 'stale_skipped'].filter((k) => out[k] !== p[k]);
      return bad.length ? bad.map((k) => `${k} = ${out[k]}, the documented strategy makes ${p[k]}`).join('; ') : null;
    },
  },
  'settled-costs-are-final': {
    title: 'every settled vertex is settled once, in non-decreasing order, at its true distance (Bellman-Ford)',
    check(input, out) {
      const s = out.settled;
      if (!Array.isArray(s)) return 'the output has no settled list';
      const d = bellmanFord(input.edges, input.start);
      const seen = new Set();
      for (let k = 0; k < s.length; k++) {
        const { vertex, cost } = s[k] ?? {};
        if (seen.has(vertex)) return `${vertex} is settled twice`;
        seen.add(vertex);
        if (d.get(vertex) !== cost) return `${vertex} is settled at ${cost}, its distance is ${d.get(vertex)}`;
        if (k && cost < s[k - 1].cost) return `${vertex} at ${cost} is settled after ${s[k - 1].vertex} at ${s[k - 1].cost}`;
      }
      if (out.status === 'found' && s.at(-1)?.vertex !== input.target) return 'the search stopped without settling the target last';
      return null;
    },
  },
  'graph-trace-replays': {
    title: 'the events are a run of the method on this graph: least-first pops, edges relaxed in input order, pushes only on improvement, counts that match the output',
    check(input, out) { return replayError(input, out); },
  },
};

/** Judge `properties` of an output, naming every violated one; never the package's own check. */
function judge(input, output, properties) {
  const violations = [];
  for (const id of properties) {
    const p = PROPERTIES[id];
    if (!p) { violations.push({ property: id, message: 'no such property' }); continue; }
    let message;
    try { message = p.check(input, output ?? {}); } catch (e) { message = `could not be judged: ${e instanceof Error ? e.message : e}`; }
    if (message) violations.push({ property: id, message });
  }
  return { ok: violations.length === 0, violations };
}

/** A path expectation: one exact path, or any of `path_in` when ties allow several. */
const pathsOf = (e) => e.path_in ?? (e.path ? [e.path] : null);

export const ORACLES = {
  'dijkstra-certificate': {
    title: 'the LP-dual potentials certificate (Bellman-Ford, a different algorithm), the documented strategy re-implemented for the counters, and a replay of the trace',
    judge,
    /** null when a reference case is itself right: certified by the potentials, counters predicted. */
    caseError(c) {
      const input = c?.input;
      if (!Array.isArray(input?.edges)) return 'the case has no edges';
      const e = c.expect ?? {};
      const req = certificateRequest(input);
      const paths = pathsOf(e);
      if (e.status === 'no_path') {
        const v = certifyShortestPath(req, { status: 'no_path', cost: null, path: [] });
        if (!v.ok) return `expects no_path: ${v.reasons.join('; ')}`;
      } else if (e.status === 'found') {
        if (!paths?.length) return 'a found case names its path (path, or path_in for ties)';
        for (const path of paths) {
          const v = certifyShortestPath(req, { status: 'found', cost: e.cost, path });
          if (!v.ok) return `expects ${JSON.stringify(path)} at ${e.cost}: ${v.reasons.join('; ')}`;
        }
      } else return `status must be found or no_path, not ${JSON.stringify(e.status)}`;
      const p = predictDijkstra(req);
      for (const k of ['expansions', 'pushed', 'stale_skipped']) {
        if (e[k] !== undefined && e[k] !== p[k]) return `expects ${k} = ${e[k]}, the documented strategy makes ${p[k]}`;
      }
      return null;
    },
    /** A copy of a case its own oracle must refuse (the gate's negative control plants it). */
    contradict(c) {
      const e = c.expect;
      return { ...c, expect: e.status === 'found' ? { ...e, cost: e.cost + 1 } : { status: 'found', cost: 0, path: [c.input.start, c.input.target] } };
    },
    /** null when a run's output is what a reference case expects, else why not. */
    matchesCase(c, out) {
      const e = c.expect;
      if (out.status !== e.status) return `status ${out.status}, expected ${e.status}`;
      if (e.status === 'found') {
        if (out.cost !== e.cost) return `cost ${out.cost}, expected ${e.cost}`;
        const paths = pathsOf(e);
        if (!paths.some((p) => JSON.stringify(p) === JSON.stringify(out.path))) return `path ${JSON.stringify(out.path)}, expected ${paths.map((p) => JSON.stringify(p)).join(' or ')}`;
      } else if (out.cost !== null || out.path?.length) return 'no_path with a cost or a path';
      for (const k of ['expansions', 'pushed', 'stale_skipped']) {
        if (e[k] !== undefined && out[k] !== e[k]) return `${k} = ${out[k]}, expected ${e[k]}`;
      }
      return null;
    },
  },
};

/** Trace adapters: the typed envelope `{ step, kind, payload }` into frames; never a step invented. */
export const ADAPTERS = {
  'graph-events': {
    title: 'one operation per frame: a push or a stale drop on the frontier, a vertex settled, an edge relaxed',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((x, i) => {
        if (x?.step !== i + 1) throw new Error(`trace event ${i + 1}: step is ${JSON.stringify(x?.step)}`);
        if (!EVENT_KINDS.includes(x.kind)) throw new Error(`trace event ${i + 1}: kind is ${JSON.stringify(x.kind)}`);
        const p = x.payload;
        if (!p || typeof p !== 'object') throw new Error(`trace event ${i + 1}: no payload`);
        if (x.kind === 'relaxation') {
          if (!isName(p.from) || !isName(p.to) || !isNum(p.cost) || !isNum(p.via) || typeof p.improved !== 'boolean') throw new Error(`trace event ${i + 1}: a relaxation needs from, to, cost, via and improved`);
          return { step: x.step, kind: x.kind, from: p.from, to: p.to, cost: p.cost, via: p.via, before: isNum(p.before) ? p.before : null, improved: p.improved };
        }
        if (!isName(p.vertex) || !isNum(p.cost) || !Number.isInteger(p.size)) throw new Error(`trace event ${i + 1}: a ${x.kind} needs vertex, cost and size`);
        if (x.kind === 'frontier' && !['push', 'stale'].includes(p.op)) throw new Error(`trace event ${i + 1}: op is ${JSON.stringify(p.op)}`);
        return { step: x.step, kind: x.kind, op: x.kind === 'frontier' ? p.op : null, vertex: p.vertex, cost: p.cost, size: p.size };
      });
    },
  },
};
