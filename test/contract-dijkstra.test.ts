// The Algorithm Contract of Dijkstra's algorithm (ADR 0031) against the real package, run in the
// lab module (the Rust runtime in wasm) as the IDE runs it. The judge is the LP-dual potentials
// certificate of scripts/lib/mcp-certificates-core.mjs and a replay of the trace, outside the
// editable Rhai: reference cases, seeded random graphs, the certificate module's own mutants,
// broken variants named by the invariant they break, refusals, the trace view and the gate.
import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CERTIFIED, randomShortestPath } from '../scripts/lib/mcp-certificates-core.mjs';
import { ADAPTERS as GRAPH_ADAPTERS, certificateRequest, ORACLES as GRAPH_ORACLES, PROPERTIES as GRAPH_PROPERTIES, replayError, VALIDATORS as GRAPH_VALIDATORS, type GraphFrame } from '../src/contract/dijkstra.mjs';
import { graphCaption, graphSvg, stateAt } from '../src/contract/graph-view';
import { ADAPTERS, epistemicStatus, idsOf, mergeRegistries, ORACLES, preconditionFailures, PROPERTIES, VALIDATORS } from '../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../src/contract/run';
import { VIEWS, viewFor } from '../src/contract/views';
// @ts-expect-error -- plain ESM shared with the node tooling
import { canonical, copyOf, sha, verify } from '../scripts/lib/contract.mjs';
import { testClient } from './support/lab';

const ROOT = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
const contract = JSON.parse(text('algorithms/dijkstra/contract.json')) as Contract;
const source = text('algorithms/dijkstra/algorithm.rhai');
type Input = { edges: { from: string; to: string; cost: number }[]; start: string; target: string };
const cases = JSON.parse(text('algorithms/dijkstra/cases.json')).cases as { id: string; input: Input; expect: Record<string, unknown> }[];
const lab = testClient();
const ORACLE = 'dijkstra-certificate';
const props = contract.declarations.contract.properties;
const E = (from: string, to: string, cost: number) => ({ from, to, cost });
const REF = cases.find((c) => c.id === 'reference-graph')!.input;
const run = async (input: unknown, src = source) => evaluate(lab, contract, src, input);
const output = async (input: Input) => (await run(input)).output as Record<string, any>;

describe('the reference package', () => {
  for (const c of cases) {
    it(`case ${c.id}: the run matches the independent expectation and the oracle holds`, async () => {
      const e = await run(c.input);
      expect(e.status).toBe('ok');
      expect(ORACLES[ORACLE].matchesCase(c, e.output)).toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength((e.output!.events as unknown[]).length);
    });
  }
  it('the contract names the certificate oracle, its properties and the graph trace', () => {
    expect(contract.registry).toEqual({ validators: ['weighted-digraph', 'non-negative-costs', 'endpoints-are-vertices'], oracle: ORACLE, properties: ['certified-by-potentials', 'counters-match-strategy', 'settled-costs-are-final', 'graph-trace-replays'], adapter: 'graph-events' });
    expect(contract.declarations.contract.trace.path).toBe('events');
    expect(contract.epistemics.relation_to_rhai).toBe('model-only');
    expect(contract.evidence.lean).toMatchObject({ file: 'algorithms/dijkstra/algorithm.lean', sorry_free: true });
  });
  it('frames are the events the script emitted, in the typed envelope, never synthetic', async () => {
    const e = await run(REF);
    const events = e.output!.events as { step: number; kind: string; payload: Record<string, unknown> }[];
    expect(e.frames.map((f) => (f as unknown as GraphFrame).kind)).toEqual(events.map((x) => x.kind));
    expect(events.every((x, i) => x.step === i + 1)).toBe(true);
    expect(new Set(events.map((x) => x.kind))).toEqual(new Set(['frontier', 'visit', 'relaxation']));
    expect(events.at(-1)).toMatchObject({ kind: 'visit', payload: { vertex: 'B', cost: 10 } });
  });
  it('the capability the lab serves (schema-checked invocation) answers as the edited-source run does', async () => {
    const env = await lab.ask({ op: 'invoke', id: 'algoglyph.dijkstra', input: REF, check: true });
    if (!env.ok) throw new Error(env.error.message);
    const served = (env.result as { output: Record<string, any>; check: boolean }).output;
    expect((env.result as { check: boolean }).check).toBe(true);
    const direct = await output(REF);
    const pick = (o: any) => ({ status: o.status, cost: o.cost, path: o.path, expansions: o.expansions, pushed: o.pushed, stale_skipped: o.stale_skipped, events: o.events.length });
    expect(pick(served)).toEqual(pick(direct));
    expect(ORACLES[ORACLE].judge(REF, served, props)).toEqual({ ok: true, violations: [] });
  });
});

describe('seeded random graphs: every run is certified and follows the documented strategy', () => {
  it('120 seeds of the certificate module generator (self-loops, parallel and zero-cost edges, quarters)', async () => {
    const failures: string[] = [];
    for (let seed = 1; seed <= 120; seed++) {
      const req = randomShortestPath(seed);
      const input = { edges: req.input.graph.edges, start: req.params.start, target: req.params.target };
      expect(preconditionFailures(contract.registry.validators, input)).toEqual([]);
      const e = await run(input);
      if (e.status !== 'ok' || !e.verdict!.ok || e.ownCheck !== true) failures.push(`${seed}: ${e.message ?? JSON.stringify(e.verdict)}`);
    }
    expect(failures).toEqual([]);
  });
});

describe('the certificate module mutants: corrupted answers are refused by the oracle', () => {
  const tool = CERTIFIED.algoglyph_graph_dijkstra;
  it('every mutant of 40 seeded answers fails certified-by-potentials', async () => {
    let seen = 0;
    const names = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const req = randomShortestPath(seed);
      const input = { edges: req.input.graph.edges, start: req.params.start, target: req.params.target };
      const out = await output(input);
      expect(tool.certify(certificateRequest(input), out).ok).toBe(true);
      for (const [name, bad] of Object.entries(tool.mutants(out, req))) {
        const v = ORACLES[ORACLE].judge(input, bad, props);
        expect(v.violations.map((x) => x.property), `${seed} ${name}`).toContain('certified-by-potentials');
        seen++;
        names.add(name);
      }
    }
    expect(seen).toBeGreaterThan(60);
    expect(names).toEqual(new Set(['fake path', 'cost + 1/4', 'cost − 1/4', 'fake no_path', 'drop a vertex']));
  });
});

describe('preconditions and refusals', () => {
  const refused: [string, unknown, string][] = [
    ['a negative cost', { edges: [E('A', 'B', -1)], start: 'A', target: 'B' }, 'non-negative-costs'],
    ['a cost past the bound', { edges: [E('A', 'B', 2e9)], start: 'A', target: 'B' }, 'non-negative-costs'],
    ['an empty graph', { edges: [], start: 'A', target: 'A' }, 'weighted-digraph'],
    ['an unknown target', { edges: [E('A', 'B', 1)], start: 'A', target: 'Z' }, 'endpoints-are-vertices'],
    ['an unknown start', { edges: [E('A', 'B', 1)], start: 'Z', target: 'B' }, 'endpoints-are-vertices'],
    ['edges that are not a list', { edges: 'A-B', start: 'A', target: 'B' }, 'weighted-digraph'],
    ['too many edges', { edges: Array.from({ length: 2001 }, () => E('A', 'B', 1)), start: 'A', target: 'B' }, 'weighted-digraph'],
    ['an edge with no name', { edges: [E('', 'B', 1)], start: 'A', target: 'B' }, 'weighted-digraph'],
    ['a cost that is not a number', { edges: [{ from: 'A', to: 'B', cost: '1' }], start: 'A', target: 'B' }, 'weighted-digraph'],
    ['a start that is not a name', { edges: [E('A', 'B', 1)], start: 1, target: 'B' }, 'weighted-digraph'],
    ['a target that is not a name', { edges: [E('A', 'B', 1)], start: 'A', target: null }, 'weighted-digraph'],
  ];
  for (const [what, input, validator] of refused) {
    it(`${what} is refused by ${validator} before the script runs`, async () => {
      const e = await run(input);
      expect(e.status).toBe('precondition');
      expect(e.failures.map((f) => f.validator)).toContain(validator);
      expect(e.output).toBeNull();
    });
  }
  it('the validators answer null on a missing request rather than throwing', () => {
    expect(GRAPH_VALIDATORS['non-negative-costs'].check(undefined)).toBeNull();
    expect(GRAPH_VALIDATORS['endpoints-are-vertices'].check(undefined)).toMatch(/no vertex/);
  });
  const thrown: [string, Input | Record<string, unknown>, RegExp][] = [
    ['an empty graph', { edges: [], start: 'A', target: 'A' }, /at least one edge/],
    ['a negative cost', { edges: [E('A', 'B', -0.25)], start: 'A', target: 'B' }, /no negative cost/],
    ['a cost that is not a number', { edges: [{ from: 'A', to: 'B', cost: 'x' }], start: 'A', target: 'B' }, /is a number/],
    ['an unnamed end', { edges: [{ from: 'A', to: 3, cost: 1 }], start: 'A', target: 'B' }, /non-empty vertex names/],
    ['an unknown start', { edges: [E('A', 'B', 1)], start: 'Q', target: 'B' }, /no vertex 'Q'/],
    ['an unknown target', { edges: [E('A', 'B', 1)], start: 'A', target: 'Q' }, /no vertex 'Q'/],
  ];
  for (const [what, input, message] of thrown) {
    it(`run() itself refuses ${what}, for the callers that skip the validators`, async () => {
      const env = await lab.ask({ op: 'eval', script: `${source}\nrun(input)`, scope: { input } });
      expect(env.ok).toBe(false);
      if (!env.ok) expect(env.error.message).toMatch(message);
    });
  }
});

describe('broken variants: the oracle names the violated invariant', () => {
  for (const ex of contract.declarations.pedagogy.exercises) {
    it(`exercise ${ex.id}`, async () => {
      const e = await run(ex.input, mutate(source, ex.mutations!));
      expect(e.status).toBe('ok');
      expect(e.verdict!.ok).toBe(false);
      const named = e.verdict!.violations.map((v) => v.property);
      for (const want of ex.violates!) expect(named).toContain(want);
      for (const v of e.verdict!.violations) expect(v.message.length).toBeGreaterThan(10);
    });
  }
  it('relax-on-ties keeps an optimal, certified cost: the strategy and the replay catch it, the certificate does not', async () => {
    const ex = contract.declarations.pedagogy.exercises.find((x) => x.id === 'relax-on-ties')!;
    const e = await run(ex.input, mutate(source, ex.mutations!));
    expect(e.output).toMatchObject({ status: 'found', cost: 2, path: ['S', 'B', 'T'] });
    expect(e.verdict!.violations.map((v) => v.property).sort()).toEqual(['counters-match-strategy', 'graph-trace-replays']);
  });
  it('a check() rewritten to return true passes itself and is still refused by the oracle', async () => {
    const lying = contract.declarations.pedagogy.exercises.find((x) => x.id === 'check-lies')!;
    const honest = contract.declarations.pedagogy.exercises.find((x) => x.id === 'max-heap')!;
    const a = await run(lying.input, mutate(source, lying.mutations!));
    const b = await run(honest.input, mutate(source, honest.mutations!));
    expect(a.ownCheck).toBe(true);
    expect(a.verdict!.ok).toBe(false);
    expect(b.ownCheck).toBe(false);
    expect(a.output).toMatchObject({ status: 'found', cost: 13 });
    expect(epistemicStatus({ formal: { relation_to_rhai: 'model-only', proved: true }, oracleOk: a.verdict!.ok }).id).toBe('not-verified');
  });
  it('a run() that emits no events is judged, and its missing trace is named', async () => {
    const lazy = mutate(source, [{ find: '        events: events,\n', replace: '' }]);
    const e = await run(REF, lazy);
    expect(e.verdict!.violations.map((v) => v.property)).toEqual(['graph-trace-replays']);
    expect(e.frameError).toMatch(/not a list/);
  });
  it('stopping when the target is first reached, not settled, is caught on the reference graph', async () => {
    const early = mutate(source, [{ find: '        if u == t {\n            break;\n        }\n', replace: '' },
      { find: '                parent[e.to] = u;\n', replace: '                parent[e.to] = u;\n                if e.to == t { done[t] = true; break; }\n' }]);
    const e = await run(REF, early);
    expect(e.verdict!.ok).toBe(false);
  });
});

describe('the properties and the replay, one by one, on a hand-made output', () => {
  const input: Input = { edges: [E('S', 'A', 1), E('A', 'T', 1)], start: 'S', target: 'T' };
  const good = () => ({
    status: 'found', cost: 2, path: ['S', 'A', 'T'], expansions: 3, pushed: 3, stale_skipped: 0,
    settled: [{ vertex: 'S', cost: 0 }, { vertex: 'A', cost: 1 }, { vertex: 'T', cost: 2 }],
    events: [
      { step: 1, kind: 'frontier', payload: { op: 'push', vertex: 'S', cost: 0, size: 1 } },
      { step: 2, kind: 'visit', payload: { vertex: 'S', cost: 0, size: 0 } },
      { step: 3, kind: 'relaxation', payload: { from: 'S', to: 'A', cost: 1, via: 1, before: null, improved: true } },
      { step: 4, kind: 'frontier', payload: { op: 'push', vertex: 'A', cost: 1, size: 1 } },
      { step: 5, kind: 'visit', payload: { vertex: 'A', cost: 1, size: 0 } },
      { step: 6, kind: 'relaxation', payload: { from: 'A', to: 'T', cost: 1, via: 2, before: null, improved: true } },
      { step: 7, kind: 'frontier', payload: { op: 'push', vertex: 'T', cost: 2, size: 1 } },
      { step: 8, kind: 'visit', payload: { vertex: 'T', cost: 2, size: 0 } },
    ] as any[],
  });
  it('hold on a good output', () => {
    for (const id of props) expect(PROPERTIES[id].check(input, good()), id).toBeNull();
    expect(GRAPH_PROPERTIES['graph-trace-replays'].check(input, good())).toBeNull();
  });
  const edit = (f: (o: ReturnType<typeof good>) => void) => { const o = good(); f(o); return o; };
  const bad: [string, string, ReturnType<typeof good>, RegExp][] = [
    ['certified-by-potentials', 'a cost above the bound', edit((o) => { o.cost = 3; }), /lower bound/],
    ['counters-match-strategy', 'a pushed count off by one', edit((o) => { o.pushed = 4; }), /pushed = 4/],
    ['settled-costs-are-final', 'no settled list', edit((o) => { (o as any).settled = null; }), /no settled list/],
    ['settled-costs-are-final', 'a vertex settled twice', edit((o) => { o.settled[1] = { vertex: 'S', cost: 0 }; }), /settled twice/],
    ['settled-costs-are-final', 'a settled cost that is not the distance', edit((o) => { o.settled[1].cost = 5; }), /distance is 1/],
    ['settled-costs-are-final', 'settlements out of order', edit((o) => { o.settled = [{ vertex: 'S', cost: 0 }, { vertex: 'T', cost: 2 }, { vertex: 'A', cost: 1 }]; }), /settled after/],
    ['settled-costs-are-final', 'a found search that stops without the target', edit((o) => { o.settled.pop(); }), /without settling the target/],
    ['graph-trace-replays', 'no events', edit((o) => { (o as any).events = undefined; }), /no events/],
    ['graph-trace-replays', 'a step out of sequence', edit((o) => { o.events[2].step = 9; }), /has step 9/],
    ['graph-trace-replays', 'a first push that is not the start', edit((o) => { o.events[0].payload.vertex = 'A'; }), /first push must be the start/],
    ['graph-trace-replays', 'a push no relaxation asked for', edit((o) => { o.events[3].payload.cost = 7; }), /no improving relaxation asked for/],
    ['graph-trace-replays', 'an improving relaxation with no push', edit((o) => { o.events.splice(3, 1); o.events.forEach((x, i) => { x.step = i + 1; }); }), /not followed by its push/],
    ['graph-trace-replays', 'a pop before the edges are relaxed', edit((o) => { o.events.splice(2, 2); o.events.forEach((x, i) => { x.step = i + 1; }); }), /empty frontier|still had/],
    ['graph-trace-replays', 'a pop that is not the least entry', edit((o) => { o.events[4].payload.cost = 9; }), /least entry/],
    ['graph-trace-replays', 'a stale drop of the live entry', edit((o) => { o.events[4] = { step: 5, kind: 'frontier', payload: { op: 'stale', vertex: 'A', cost: 1, size: 0 } }; }), /live entry/],
    ['graph-trace-replays', 'a relaxation of the wrong edge', edit((o) => { o.events[2].payload.to = 'T'; }), /next edge is/],
    ['graph-trace-replays', 'a wrong via', edit((o) => { o.events[2].payload.via = 4; }), /via 4/],
    ['graph-trace-replays', 'a wrong before', edit((o) => { o.events[2].payload.before = 3; }), /before 3/],
    ['graph-trace-replays', 'a wrong improved flag', edit((o) => { o.events[2].payload.improved = false; }), /improved = false/],
    ['graph-trace-replays', 'a relaxation with no edge left', edit((o) => { o.events.splice(4, 0, { step: 0, kind: 'relaxation', payload: { from: 'S', to: 'A', cost: 1, via: 1, before: 1, improved: false } }); o.events.forEach((x, i) => { x.step = i + 1; }); }), /no edge left/],
    ['graph-trace-replays', 'an unknown kind', edit((o) => { o.events[1].kind = 'teleport'; }), /kind "teleport"/],
    ['graph-trace-replays', 'an unknown frontier op', edit((o) => { o.events[1] = { step: 2, kind: 'frontier', payload: { op: 'peek' } }; }), /op "peek"/],
    ['graph-trace-replays', 'a wrong frontier size', edit((o) => { o.events[0].payload.size = 3; }), /frontier size 3/],
    ['graph-trace-replays', 'events after the target is settled', edit((o) => { o.events.push({ step: 9, kind: 'frontier', payload: { op: 'push', vertex: 'X', cost: 0 } }); }), /trace goes on/],
    ['graph-trace-replays', 'a trace that ends owing a push', edit((o) => { o.events.splice(6); }), /owes/],
    ['graph-trace-replays', 'a trace that ends with edges unrelaxed', edit((o) => { o.events.splice(4); o.events.splice(2); }), /unrelaxed/],
    ['graph-trace-replays', 'expansions that disagree with the visits', edit((o) => { o.expansions = 2; }), /expansions = 2/],
    ['graph-trace-replays', 'pushed that disagrees with the pushes', edit((o) => { o.pushed = 2; }), /pushed = 2/],
    ['graph-trace-replays', 'stale_skipped that disagrees with the drops', edit((o) => { o.stale_skipped = 1; }), /stale_skipped = 1/],
    ['graph-trace-replays', 'a settled list that is not the visits', edit((o) => { o.settled[2].vertex = 'Q'; }), /not the visits/],
    ['graph-trace-replays', 'a status the trace contradicts', edit((o) => { o.status = 'no_path'; }), /settles the target, the output says no_path/],
  ];
  for (const [id, what, out, message] of bad) it(`${id} is violated by ${what}`, () => expect(PROPERTIES[id].check(input, out)).toMatch(message));
  it('the replay follows a stale drop and a run that empties its frontier without the target', () => {
    const miss: Input = { edges: [E('S', 'A', 5), E('S', 'B', 1), E('B', 'A', 1), E('X', 'S', 1)], start: 'S', target: 'X' };
    const events = [
      { step: 1, kind: 'frontier', payload: { op: 'push', vertex: 'S', cost: 0, size: 1 } },
      { step: 2, kind: 'visit', payload: { vertex: 'S', cost: 0, size: 0 } },
      { step: 3, kind: 'relaxation', payload: { from: 'S', to: 'A', cost: 5, via: 5, before: null, improved: true } },
      { step: 4, kind: 'frontier', payload: { op: 'push', vertex: 'A', cost: 5, size: 1 } },
      { step: 5, kind: 'relaxation', payload: { from: 'S', to: 'B', cost: 1, via: 1, before: null, improved: true } },
      { step: 6, kind: 'frontier', payload: { op: 'push', vertex: 'B', cost: 1, size: 2 } },
      { step: 7, kind: 'visit', payload: { vertex: 'B', cost: 1, size: 1 } },
      { step: 8, kind: 'relaxation', payload: { from: 'B', to: 'A', cost: 1, via: 2, before: 5, improved: true } },
      { step: 9, kind: 'frontier', payload: { op: 'push', vertex: 'A', cost: 2, size: 2 } },
      { step: 10, kind: 'visit', payload: { vertex: 'A', cost: 2, size: 1 } },
      { step: 11, kind: 'frontier', payload: { op: 'stale', vertex: 'A', cost: 5, size: 0 } },
    ];
    const out = { status: 'no_path', cost: null, path: [], expansions: 3, pushed: 4, stale_skipped: 1, events, settled: [{ vertex: 'S', cost: 0 }, { vertex: 'B', cost: 1 }, { vertex: 'A', cost: 2 }] };
    expect(replayError(miss, out)).toBeNull();
    expect(ORACLES[ORACLE].judge(miss, out, props)).toEqual({ ok: true, violations: [] });
    expect(replayError(miss, { ...out, events: events.slice(0, 10) })).toMatch(/1 entries on the frontier/);
    const settleStale = [...events.slice(0, 10), { step: 11, kind: 'visit', payload: { vertex: 'A', cost: 5, size: 0 } }];
    expect(replayError(miss, { ...out, events: settleStale })).toMatch(/a stale entry/);
  });
  it('the oracle reports a property it does not know and one that throws', () => {
    expect(ORACLES[ORACLE].judge(input, good(), ['nope']).violations[0].message).toMatch(/no such property/);
    expect(ORACLES[ORACLE].judge(input, null, ['certified-by-potentials']).violations[0].message).toMatch(/could not be judged/);
  });
});

describe('the reference cases are themselves checked', () => {
  const o = GRAPH_ORACLES[ORACLE];
  const base = { input: { edges: [E('A', 'B', 1)], start: 'A', target: 'B' } };
  it('refuses a case the certificate or the strategy contradicts', () => {
    expect(o.caseError({ ...base, expect: { status: 'found', cost: 1, path: ['A', 'B'], expansions: 2, pushed: 2, stale_skipped: 0 } })).toBeNull();
    expect(o.caseError({ input: {}, expect: {} })).toMatch(/no edges/);
    expect(o.caseError({ ...base, expect: { status: 'no_path' } })).toMatch(/expects no_path/);
    expect(o.caseError({ ...base, expect: { status: 'found', cost: 1 } })).toMatch(/names its path/);
    expect(o.caseError({ ...base, expect: { status: 'found', cost: 2, path: ['A', 'B'] } })).toMatch(/at 2/);
    expect(o.caseError({ ...base, expect: { status: 'maybe' } })).toMatch(/found or no_path/);
    expect(o.caseError({ ...base, expect: { status: 'found', cost: 1, path_in: [['A', 'B']], pushed: 9 } })).toMatch(/pushed = 9/);
  });
  it('contradicts a case so that the oracle refuses it (the gate plants this)', () => {
    const found = { input: { edges: [E('A', 'B', 1)], start: 'A', target: 'B' }, expect: { status: 'found', cost: 1, path: ['A', 'B'] } };
    expect(o.caseError(found)).toBeNull();
    expect(o.contradict(found).expect.cost).toBe(2);
    expect(o.caseError(o.contradict(found))).toMatch(/lower bound|sums to/);
    const miss = { input: { edges: [E('A', 'B', 1)], start: 'B', target: 'A' }, expect: { status: 'no_path' } };
    expect(o.caseError(miss)).toBeNull();
    expect(o.contradict(miss).expect).toEqual({ status: 'found', cost: 0, path: ['B', 'A'] });
    expect(o.caseError(o.contradict(miss))).not.toBeNull();
  });
  it('matches a run against a case field by field', () => {
    const c = { expect: { status: 'found', cost: 1, path: ['A', 'B'], expansions: 2 } };
    expect(o.matchesCase(c, { status: 'no_path' })).toMatch(/status/);
    expect(o.matchesCase(c, { status: 'found', cost: 2 })).toMatch(/cost 2/);
    expect(o.matchesCase(c, { status: 'found', cost: 1, path: ['A', 'C', 'B'] })).toMatch(/path/);
    expect(o.matchesCase(c, { status: 'found', cost: 1, path: ['A', 'B'], expansions: 3 })).toMatch(/expansions = 3/);
    expect(o.matchesCase({ expect: { status: 'no_path' } }, { status: 'no_path', cost: 0, path: [] })).toMatch(/with a cost/);
    expect(o.matchesCase({ expect: { status: 'no_path' } }, { status: 'no_path', cost: null, path: [] })).toBeNull();
  });
});

describe('the graph-events adapter', () => {
  const frames = GRAPH_ADAPTERS['graph-events'].frames;
  it('turns the envelope into frames, and refuses what is not one', () => {
    expect(frames([{ step: 1, kind: 'frontier', payload: { op: 'push', vertex: 'S', cost: 0, size: 1 } }])[0]).toEqual({ step: 1, kind: 'frontier', op: 'push', vertex: 'S', cost: 0, size: 1 });
    expect(frames([{ step: 1, kind: 'relaxation', payload: { from: 'S', to: 'A', cost: 1, via: 1, before: null, improved: true } }])[0]).toMatchObject({ before: null, improved: true });
    expect(() => frames('x')).toThrow(/not a list/);
    expect(() => frames([{ step: 2, kind: 'visit', payload: {} }])).toThrow(/step is 2/);
    expect(() => frames([{ step: 1, kind: 'jump', payload: {} }])).toThrow(/kind is "jump"/);
    expect(() => frames([{ step: 1, kind: 'visit' }])).toThrow(/no payload/);
    expect(() => frames([{ step: 1, kind: 'relaxation', payload: { from: 'S' } }])).toThrow(/needs from, to/);
    expect(() => frames([{ step: 1, kind: 'visit', payload: { vertex: 'S', cost: 0 } }])).toThrow(/needs vertex, cost and size/);
    expect(() => frames([{ step: 1, kind: 'frontier', payload: { op: 'peek', vertex: 'S', cost: 0, size: 1 } }])).toThrow(/op is "peek"/);
  });
});

describe('the graph view, drawn from the frames only', () => {
  const view = async () => {
    const e = await run(REF);
    return { edges: REF.edges, start: REF.start, target: REF.target, frames: e.frames as unknown as GraphFrame[] };
  };
  it('steps through settled, frontier and the edge being relaxed', async () => {
    const v = await view();
    const before = graphSvg({ ...v, upto: 0 });
    expect(before).toContain('data-settled="0"');
    expect(before).not.toContain('data-state="settled"');
    const third = graphSvg({ ...v, upto: 3 });
    expect(third).toContain('data-relaxing="improved"');
    expect(third).toMatch(/data-vertex="A" data-state="settled"/);
    const all = graphSvg({ ...v, upto: v.frames.length });
    expect(all).toContain('data-settled="5"');
    expect(all).toContain(`data-contract-shown="${v.frames.length}"`);
    expect((all.match(/data-tree=""/g) ?? []).length).toBeGreaterThan(3);
    const kept = v.frames.findIndex((f) => f.kind === 'relaxation' && !f.improved);
    expect(graphSvg({ ...v, upto: kept + 1 })).toContain('data-relaxing="kept"');
    const s = stateAt(v.frames, v.frames.length);
    expect(s.cost.get('B')).toBe(10);
    expect(s.parent.get('B')).toBe('E');
  });
  it('escapes every name, so a script or a reader cannot inject markup', () => {
    const edges = [E('<b>"x"&', "y'", 1), E("y'", "y'", 0)];
    const svg = graphSvg({ edges, start: '<b>"x"&', target: "y'", frames: [], upto: 0 });
    expect(svg).not.toContain('<b>');
    expect(svg).toContain('&#60;b&#62;&#34;x&#34;&#38;');
    expect(svg).toContain('data-edge="1"');
  });
  it('captions every kind of operation', async () => {
    const v = await view();
    expect(graphCaption(v.frames, 0)).toMatch(/Before the first operation/);
    expect(graphCaption([], 0)).toMatch(/no operations/);
    const caps = v.frames.map((_, i) => graphCaption(v.frames, i + 1));
    expect(caps.some((c) => /settle A at cost 0/.test(c))).toBe(true);
    expect(caps.some((c) => /reaches B for the first time/.test(c))).toBe(true);
    expect(caps.some((c) => /improves on 13/.test(c))).toBe(true);
    expect(caps.some((c) => /does not improve/.test(c))).toBe(true);
    expect(caps.some((c) => /push C at 2 onto the frontier/.test(c))).toBe(true);
    const push = (size: number) => graphCaption([{ step: 1, kind: 'frontier', op: 'push', vertex: 'S', cost: 0, size }], 1);
    expect(push(1)).toContain('entry)');
    expect(push(3)).toContain('entries)');
    expect(caps.some((c) => /drop a stale entry of D at 8/.test(c))).toBe(true);
  });
});

describe('the views by adapter, and the registry they come from', () => {
  it('every view names an adapter in the registry, and graph-events has its own', () => {
    // An adapter with no view of its own gets the generic trace table (src/contract/views.ts).
    const adapters = new Set(idsOf('adapter'));
    for (const id of Object.keys(VIEWS)) expect(adapters.has(id), id).toBe(true);
    expect(viewFor('graph-events')).toBe(VIEWS['graph-events']);
  });
  it('the graph view captions a step in Step mode and counts the operations otherwise', () => {
    const f = [{ step: 1, kind: 'frontier', op: 'push', vertex: 'S', cost: 0, size: 1 }];
    expect(viewFor('graph-events').caption(f, 1, 'step')).toMatch(/push S at 0/);
    expect(viewFor('graph-events').caption(f, 1, 'run')).toBe('1 operation in the trace the script emitted.');
    expect(viewFor('graph-events').caption([...f, { ...f[0], step: 2 }], 2, 'run')).toBe('2 operations in the trace the script emitted.');
  });
  it('the graph view reads a request without edges as an empty graph', () => {
    expect(viewFor('graph-events').svg({}, [], 0)).toContain('0 vertices');
  });
  it('the per-algorithm module is merged in, and an id defined twice is refused', () => {
    for (const [reg, mine] of [[VALIDATORS, GRAPH_VALIDATORS], [PROPERTIES, GRAPH_PROPERTIES], [ORACLES, GRAPH_ORACLES], [ADAPTERS, GRAPH_ADAPTERS]] as const) {
      for (const id of Object.keys(mine)) expect((reg as Record<string, unknown>)[id]).toBe((mine as Record<string, unknown>)[id]);
    }
    expect(mergeRegistries({ 'a.mjs': { VALIDATORS: { x: 1 } }, 'b.mjs': { VALIDATORS: { y: 2 } } }).validator).toEqual({ x: 1, y: 2 });
    expect(() => mergeRegistries({ 'a.mjs': { VALIDATORS: { x: 1 } }, 'b.mjs': { VALIDATORS: { x: 2 } } })).toThrow(/defined by/);
  });
});

describe('the gate on the dijkstra contract', () => {
  it('holds, content-addressed and versioned', () => {
    expect(verify(ROOT).filter((m: string) => m.startsWith('dijkstra'))).toEqual([]);
    const { digest, ...rest } = contract as unknown as Record<string, unknown>;
    expect(digest).toBe(sha(canonical(rest)));
    expect(contract.history.at(-1)).toEqual({ version: contract.version, digest: (contract as unknown as { declarations_digest: string }).declarations_digest });
  });
  const planted: [string, string, string, string, RegExp][] = [
    ['an unbumped change to an exercise', 'algorithms/dijkstra/README.md', 'Turn the priority queue around', 'Reverse the priority queue', /changed without a version bump/],
    ['an unknown property id', 'algorithms/dijkstra/README.md', '  - counters-match-strategy\n  - settled', '  - counters-nope\n  - settled', /unknown property id "counters-nope"/],
    ['an unknown adapter id', 'algorithms/dijkstra/README.md', 'adapter: graph-events', 'adapter: graph-nope', /unknown adapter id "graph-nope"/],
    ['an exercise mutation that no longer applies', 'algorithms/dijkstra/README.md', "via <= before;' }", "via <= before;' }\n    - { find: 'no such text', replace: 'x' }", /occurs 0 times/],
    ['a bridge claimed with no bridge theorem', 'algorithms/dijkstra/README.md', 'relation_to_rhai: model-only', 'relation_to_rhai: bridged', /no theorem rhai_refines_model/],
    ['a reference case the certificate contradicts', 'algorithms/dijkstra/cases.json', '"cost": 10,', '"cost": 11,', /case reference-graph: expects/],
    ['a reference case with a wrong counter', 'algorithms/dijkstra/cases.json', '"stale_skipped": 1\n', '"stale_skipped": 2\n', /expects stale_skipped = 2/],
    ['a reference case that breaks a precondition', 'algorithms/dijkstra/cases.json', '"cost": 13', '"cost": -13', /breaks non-negative-costs/],
    ['a script edited after its README was derived', 'algorithms/dijkstra/algorithm.rhai', '\nfn meta()', '\n// edited\nfn meta()', /README\.md is stale/],
    ['a Lean sorry', 'algorithms/dijkstra/algorithm.lean', 'end Algoglyph.Dijkstra', 'theorem planted : 1 = 2 := by sorry\n\nend Algoglyph.Dijkstra', /holds a sorry or admit/],
  ];
  for (const [name, file, from, to, refusal] of planted) {
    it(`refuses ${name}`, () => {
      const tmp = copyOf(ROOT, 'dijkstra');
      try {
        const p = join(tmp, file);
        const t = readFileSync(p, 'utf8');
        expect(t.includes(from), `${file} holds ${JSON.stringify(from)}`).toBe(true);
        writeFileSync(p, t.replace(from, to));
        expect(verify(tmp).join('\n')).toMatch(refusal);
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    });
  }
  it('the build emits the compiled contract beside the index', async () => {
    const { contractFiles } = await import('../scripts/lib/vite-contracts.mjs');
    const files = contractFiles(ROOT) as Record<string, string>;
    expect(files['contracts/dijkstra.json']).toBe(text('algorithms/dijkstra/contract.json'));
    expect(JSON.parse(files['contracts/index.json']).contracts.map((c: { id: string }) => c.id)).toContain('dijkstra');
  });
});
