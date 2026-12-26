// The workflow (intent → plan → run) as the page runs it: the Rust kernel in wasm, and the
// screen's model. References come from outside the code under test: the native build's
// committed outputs (crates/algoglyph-kernels/fixtures/workflow), node:crypto for every digest,
// Floyd–Warshall written here for the fixture's optimum, the derived manifest
// (public/capabilities.json) for every declared step, and the catalogue's entries for plate links.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { respond } from '../src/core/capability';
import { parseRoute } from '../src/core/route';
import { call, PREFIX, toolOf, type Op, type Catalogue, type Comparison, type Plan, type RunResult } from '../src/workflow/api';
import { createClient } from '../src/workflow/client';
import {
  activeExample, bindingKey, exportDoc, exportInput, formInput, graphModel, inspect, linkQuery, readQuery, REQUEST_INPUT, requestOf, resultView,
  Tickets, typeLabel,
} from '../src/workflow/model';

const FIX = 'crates/algoglyph-kernels/fixtures/workflow';
const CAT_FILE = 'crates/algoglyph-kernels/src/workflow/catalogue.json';
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const ok = <T>(e: { ok: true; result: T } | { ok: false; error: { message: string } }): T => {
  if (!e.ok) throw new Error(e.error.message);
  return e.result;
};

const cat: Catalogue = ok(call('search', {})).catalogue;
const fixtureCsv = readFileSync(`${FIX}/sample-map.csv`, 'utf8');
const planOf = (compare: boolean, input: Parameters<typeof call<'plan'>>[1]['input'] = { kind: 'fixture', id: 'sample-map' }) =>
  ok(call('plan', { intent: { goal: 'shortest_path', start: 'A', target: 'B', compare_expansions: compare, heuristic: 'auto' }, input }));
const runOf = (plan: Plan, input: Parameters<typeof call<'run'>>[1]['input'] = { kind: 'fixture', id: 'sample-map' }) => ok(call('run', { plan, input }));

/** Floyd–Warshall over the CSV: the optimum without a priority queue. */
function floyd(csv: string, from: string, to: string): number {
  const rows = csv.trim().split('\n').slice(1).map((l) => l.split(','));
  const v = [...new Set(rows.flatMap((r) => [r[0], r[1]]))];
  const ix = new Map(v.map((x, i) => [x, i]));
  const d = v.map((_, i) => v.map((__, j) => (i === j ? 0 : Infinity)));
  for (const [a, b, c] of rows) d[ix.get(a)!][ix.get(b)!] = Math.min(d[ix.get(a)!][ix.get(b)!], Number(c));
  for (let k = 0; k < v.length; k++) for (let i = 0; i < v.length; i++) for (let j = 0; j < v.length; j++) {
    if (d[i][k] + d[k][j] < d[i][j]) d[i][j] = d[i][k] + d[k][j];
  }
  return d[ix.get(from)!][ix.get(to)!];
}

describe('the kernel in wasm', () => {
  it('answers the committed native outputs byte for byte (web and MCP parity: the native build serves MCP)', () => {
    for (const name of ['path', 'compare']) {
      const req = readFileSync(`${FIX}/${name}.request.json`, 'utf8');
      const plan = respond(PREFIX.plan, req);
      expect(`${plan}\n`).toBe(readFileSync(`${FIX}/${name}.plan.json`, 'utf8'));
      const runReq = JSON.stringify({ plan: JSON.parse(plan).result, input: JSON.parse(req).input });
      expect(`${respond(PREFIX.run, runReq)}\n`).toBe(readFileSync(`${FIX}/${name}.run.json`, 'utf8'));
    }
  });

  it('names the plan, the catalogue and the fixture by SHA-256, as node:crypto computes it', () => {
    const plan = planOf(true);
    expect(plan.identity).toBe(sha(JSON.stringify({ ...plan, identity: '' })));
    expect(plan.catalogue_revision).toBe(sha(readFileSync(CAT_FILE, 'utf8')));
    expect(cat.fixtures[0].sha256).toBe(sha(fixtureCsv));
    expect(plan.input.sha256).toBe(sha(fixtureCsv));
  });

  it('declares the fixture optimum that Floyd–Warshall finds, and both searches reach it', () => {
    const f = cat.fixtures[0];
    expect(floyd(fixtureCsv, f.start, f.target)).toBe(f.optimal_cost);
    const out = runOf(planOf(true)).result as Comparison;
    expect(out.runs.map((r) => r.cost)).toEqual([f.optimal_cost, f.optimal_cost]);
    expect(out.runs.every((r) => r.valid)).toBe(true);
    // the costs are distinct, so the optimum is the one path the test can enumerate by hand
    const costs = fixtureCsv.trim().split('\n').slice(1).map((l) => l.split(',')[2]);
    expect(new Set(costs).size).toBe(costs.length);
    expect(out.runs[0].path).toEqual(['A', 'C', 'D', 'E', 'B']);
  });

  it('reads both prefilled Czech intents, and the plan is stable on re-planning', () => {
    const [a, b] = cat.examples.map((x) => ok(call('interpret', { text: x.text })));
    expect(a.status).toBe('understood');
    expect(a.intent).toMatchObject({ start: 'A', target: 'B', compare_expansions: false });
    expect(b.intent).toMatchObject({ start: 'A', target: 'B', compare_expansions: true });
    expect(planOf(true).identity).toBe(planOf(true).identity);
    expect(planOf(true).identity).not.toBe(planOf(false).identity);
    const amb = ok(call('interpret', { text: 'Dobrý den' }));
    expect(amb.status).toBe('ambiguous');
    expect(amb.options.map((o) => o.mode)).toEqual(['shortest_path', 'compare_expansions']);
  });

  it('refuses a negative weight with its line before any search runs', () => {
    const e = call('plan', {
      intent: { goal: 'shortest_path', start: 'A', target: 'B', compare_expansions: true, heuristic: 'auto' },
      input: { kind: 'csv', text: 'from,to,cost\nA,B,1\nB,A,-1\n' },
    });
    expect(e.ok).toBe(false);
    if (!e.ok) {
      expect(e.error.reason).toBe('missing_precondition');
      expect(e.error.message).toContain('line 3 (B → A) costs -1');
    }
    const bad = call('plan', { intent: planOf(false).intent, input: { kind: 'csv', text: 'from,to,cost\nA,B,x\n' } });
    expect(bad.ok ? '' : `${bad.error.reason} ${bad.error.field}`).toBe('invalid_csv line 2, cost');
  });

  it('runs through the client on this thread when no Worker exists (node)', async () => {
    const c = createClient();
    expect(c.where).toBe('main thread');
    const r = await c.call('search', { query: 'csv' });
    expect(r.ok && r.result.hits[0].id).toBe('algoglyph.graph.import-csv');
    c.close();
  });
});

describe('the screen model', () => {
  const path = planOf(false);
  const compare = planOf(true);
  const pathRun = runOf(path);
  const compareRun = runOf(compare);

  it('switching modes changes the node count, the bindings and the result renderer', () => {
    const g1 = graphModel(path, cat);
    const g2 = graphModel(compare, cat);
    expect([g1.steps, g1.edges.length, g1.layers.length]).toEqual([2, 2, 3]);
    expect([g2.steps, g2.edges.length, g2.layers.length]).toEqual([4, 6, 4]);
    expect(g2.layers.map((l) => l.map((n) => n.id))).toEqual([['input'], ['import-csv'], ['astar', 'dijkstra'], ['compare-expansions']]);
    expect(resultView(cat, pathRun.result_type, pathRun.result).renderer).toBe('path');
    expect(resultView(cat, compareRun.result_type, compareRun.result).renderer).toBe('comparison');
  });

  it('draws exactly the plan’s bindings, and every label is the catalogue’s', () => {
    const g = graphModel(compare, cat);
    expect(g.edges.map((e) => e.key)).toEqual(compare.edges.map(bindingKey));
    for (const layer of g.layers.slice(1)) {
      for (const n of layer) {
        const node = compare.nodes.find((x) => x.id === n.id)!;
        expect(n.label).toBe(node.label);
        expect(n.label.startsWith(n.step!.label)).toBe(true);
        expect(n.reads.map((r) => `${r.from}>${n.id}.${r.port}`)).toEqual(compare.edges.filter((e) => e.to.node === n.id).map(bindingKey));
      }
    }
    expect(g.layers[0][0].label).toBe(cat.fixtures[0].label);
    expect(graphModel(planOf(false, { kind: 'csv', text: fixtureCsv }), cat).layers[0][0].label).toBe('Edge table (CSV) (your CSV)');
    expect(typeLabel(cat, 'Nope')).toBe('Nope');
  });

  it('shows the result values the run produced, with the catalogue’s labels and units', () => {
    const v = resultView(cat, pathRun.result_type, pathRun.result);
    if (v.renderer !== 'path') throw new Error('path');
    expect(v.path).toEqual(['A', 'C', 'D', 'E', 'B']);
    expect(Object.fromEntries(v.fields.map((f) => [f.key, f.value]))).toEqual({ cost: '10', expansions: String((pathRun.result as { expansions: number }).expansions) });
    expect(v.fields.find((f) => f.key === 'expansions')!.unit).toBe(cat.metrics[0].unit);
    const c = resultView(cat, compareRun.result_type, compareRun.result);
    if (c.renderer !== 'comparison') throw new Error('comparison');
    const runs = (compareRun.result as Comparison).runs;
    expect(c.rows.map((r) => r.cells)).toEqual(runs.map((r) => [r.label, String(r.cost), String(r.expansions)]));
    expect(c.rows.map((r) => r.node)).toEqual(['dijkstra', 'astar']);
    expect(c.summary).toMatch(/^Every search found a path of the same cost; every path checked against the graph/);
    expect(c.rows.every((r) => r.fewest)).toBe(true);
  });

  it('renders an unknown result type by its declared fields, and a third search with no change', () => {
    const g = resultView(cat, 'WeightedDigraph', (compareRun.nodes[0].outputs as Record<string, unknown>).graph);
    expect(g.renderer).toBe('generic');
    expect(resultView(cat, 'Unknown', null)).toEqual({ renderer: 'generic', label: 'Unknown', fields: [] });
    // a third declared search with the same ports (the Rust test plans one): the model draws it
    const three: Plan = JSON.parse(JSON.stringify(compare));
    three.nodes.splice(3, 0, { ...three.nodes[1], id: 'third', label: 'Third · h = 0' });
    three.order.splice(3, 0, 'third');
    three.edges.push({ from: { node: 'import-csv', port: 'graph' }, to: { node: 'third', port: 'graph' }, type: 'WeightedDigraph' },
      { from: { node: 'third', port: 'path' }, to: { node: 'compare-expansions', port: 'runs' }, type: 'PathResult' });
    const g3 = graphModel(three, cat);
    expect(g3.layers[2].map((n) => n.label)).toEqual(['A* · h = 0', 'Dijkstra', 'Third · h = 0']);
    const r3 = JSON.parse(JSON.stringify(compareRun.result)) as Comparison;
    r3.runs.push({ ...r3.runs[1], node: 'third', label: 'Third · h = 0' });
    const v3 = resultView(cat, 'ExpansionComparison', r3);
    expect(v3.renderer === 'comparison' && v3.rows.length).toBe(3);
  });

  it('inspects a node’s real inputs and outputs', () => {
    const x = inspect(compare, compareRun, 'compare-expansions');
    expect(x.inputs.map((i) => i.from)).toEqual(['import-csv.graph', 'dijkstra.path', 'astar.path']);
    expect(x.inputs[1].value).toEqual(compareRun.nodes.find((n) => n.id === 'dijkstra')!.outputs.path);
    expect(x.outputs).toEqual({ comparison: compareRun.result });
    expect(inspect(compare, compareRun, 'import-csv').inputs[0].value).toEqual(compareRun.input);
    expect(inspect(compare, null, 'astar').reasons.map((r) => r.code)).toEqual(['no_admissible_heuristic']);
    expect(inspect(compare, null, 'astar').outputs).toBeNull();
  });

  it('exports the run request as the runner received it, and it runs again to the same output', () => {
    const meta = { run_id: 'r1', started_at: '2026-01-01T00:00:00Z', duration_ms: 1, where: 'worker' };
    const doc = exportDoc(compare, { kind: 'fixture', id: 'sample-map' }, compareRun, meta, false);
    const again = runOf(doc.request.plan, doc.request.input as { kind: 'fixture'; id: string });
    expect(again).toEqual(compareRun);
    expect(doc.request.plan.identity).toBe(compareRun.plan_identity);
    const own = planOf(true, { kind: 'csv', text: fixtureCsv });
    expect(exportInput({ kind: 'csv', text: fixtureCsv }, own, true)).toEqual({ kind: 'csv', text: fixtureCsv });
    expect(exportInput({ kind: 'csv', text: fixtureCsv }, own, false)).toMatchObject({ kind: 'reference', sha256: sha(fixtureCsv), edges: 13 });
  });

  it('derives the active example from the intent, and never lets a late answer through', () => {
    const intents = cat.examples.map((x) => ({ id: x.id, intent: ok(call('interpret', { text: x.text })).intent }));
    expect(activeExample(ok(call('interpret', { text: 'Najdi nejlevnější cestu z A do B' })).intent, intents)).toBe('cheapest-path');
    expect(activeExample(ok(call('interpret', { text: 'compare from A to B' })).intent, intents)).toBe('compare');
    expect(activeExample(ok(call('interpret', { text: 'cheapest path from A to C' })).intent, intents)).toBeNull();
    expect(activeExample(null, intents)).toBeNull();
    const t = new Tickets();
    const gen = t.change();
    const first = t.startRun(compare.identity);
    const second = t.startRun(compare.identity);
    expect(t.acceptRun(first, compare.identity)).toBe(false);
    expect(t.acceptRun(second, path.identity)).toBe(false);
    expect(t.acceptRun(second, compare.identity)).toBe(true);
    expect(t.current(gen)).toBe(true);
    t.change();
    expect(t.current(gen)).toBe(false);
    expect(t.acceptRun(second, compare.identity)).toBe(false);
    expect(new Tickets().acceptRun(1, 'x')).toBe(false);
  });

  it('puts the intent in a link, never a CSV', () => {
    const q = linkQuery({ text: 'z A do B', mode: 'compare_expansions', start: 'A', target: 'B', input: 'sample-map' });
    expect(readQuery(q)).toEqual({ text: 'z A do B', mode: 'compare_expansions', start: 'A', target: 'B', input: 'sample-map', example: undefined });
  });

  it('writes nothing of a reader’s CSV into the link: no text, no endpoints (review of #19)', () => {
    const q = linkQuery({ text: 'Najdi cestu z Praha do Brno', mode: 'compare_expansions', start: 'Praha', target: 'Brno', input: 'csv' });
    expect(q).toBe('mode=compare_expansions&input=csv');
    expect(decodeURIComponent(q)).not.toMatch(/Praha|Brno|cestu/);
    expect(readQuery(q)).toEqual({ mode: 'compare_expansions', input: 'csv', text: undefined, start: undefined, target: undefined, example: undefined });
  });

  it('sends the request a reader wrote as JSON as it stands, the planner its only judge, and names the form\'s input for it', () => {
    const input = { kind: 'fixture' as const, id: 'sample-map' };
    const intent = { goal: 'shortest_path', start: 'A', target: 'B' };
    const asked = { intent, input };
    expect(requestOf(asked)).toBe(asked);
    // the planner fills what the intent leaves out, and the form follows the plan's own intent
    expect(ok(call('plan', requestOf(asked)!)).intent).toEqual({ ...intent, compare_expansions: false, heuristic: 'auto' });
    // what the schema refuses and the planner takes is planned; what the planner refuses, it names
    expect(call('plan', requestOf({ intent: ['shortest_path', 'A', 'B', false, 'auto'], input })!).ok).toBe(true);
    for (const bad of [{}, { intent }, { input }, { intent: 'x', input }, { intent, input: 'x' }]) {
      const r = call('plan', requestOf(bad)!);
      expect(r.ok ? '' : r.error.message).toMatch(/missing field|invalid type/);
    }
    // MCP's arguments are an object: any other JSON asks nobody
    for (const none of [undefined, null, 3, 'x', [], [intent, input]]) expect(requestOf(none)).toBeNull();
    expect(formInput(input, cat)).toBe('sample-map');
    expect(formInput({ kind: 'csv', text: '' }, cat)).toBe('csv');
    for (const none of [{ kind: 'fixture' as const, id: 'gone' }, { kind: 'graph' as const, graph: { edges: [] } }]) expect(formInput(none, cat)).toBe(REQUEST_INPUT);
    // the tool that takes it is one the server publishes
    const ids = new Set(JSON.parse(readFileSync('public/capabilities.json', 'utf8')).capabilities.map((c: { id: string }) => c.id.replaceAll('.', '_')));
    for (const op of Object.keys(PREFIX) as Op[]) expect(ids).toContain(toolOf(op));
  });

  it('writes nothing of a graph typed as JSON into the link or, unasked, the export', () => {
    const q = linkQuery({ text: 'z Praha do Brno', mode: 'shortest_path', start: 'Praha', target: 'Brno', input: REQUEST_INPUT });
    expect(q).toBe('mode=shortest_path&input=request');
    const input = { kind: 'graph' as const, graph: { edges: [{ from: 'Praha', to: 'Brno', cost: 2 }, { from: 'Ostrava', to: 'Brno', cost: 1 }] } };
    const plan = ok(call('plan', { intent: { goal: 'shortest_path', start: 'Praha', target: 'Brno', compare_expansions: false, heuristic: 'auto' }, input }));
    const run = runOf(plan, input);
    const meta = { run_id: 'r', started_at: '2026-01-01T00:00:00Z', duration_ms: 1, where: 'worker' };
    const kept = JSON.stringify(exportDoc(plan, input, run, meta, false));
    expect(kept).not.toContain('Ostrava');
    expect(kept).toContain('replaced by {\\"kind\\":\\"graph\\"');
    expect(JSON.stringify(exportDoc(plan, input, run, meta, true))).toContain('Ostrava');
  });

  it('exports no row and no vertex off the answer when the CSV is not embedded (review of #19)', () => {
    const text = 'from,to,cost\nPraha,Jihlava,130\nJihlava,Brno,90\nOstrava,Olomouc,95\n';
    const input = { kind: 'csv' as const, text };
    const plan = ok(call('plan', { intent: { goal: 'shortest_path', start: 'Praha', target: 'Brno', compare_expansions: true, heuristic: 'auto' }, input }));
    const run = runOf(plan, input);
    const meta = { run_id: 'r', started_at: '2026-01-01T00:00:00Z', duration_ms: 1, where: 'worker' };
    const kept = JSON.stringify(exportDoc(plan, input, run, meta, false));
    for (const leak of ['Ostrava', 'Olomouc', 'Praha,Jihlava', ':130', ':95,', ':95}', '"from":"Praha"']) expect(kept, leak).not.toContain(leak);
    expect(kept).toContain('replaced by {\\"kind\\":\\"csv\\"');
    expect(JSON.stringify(exportDoc(plan, input, run, meta, true))).toContain('Ostrava,Olomouc,95');
    // the digest names the normalised text, so the same file saved with a BOM and CRLF reproduces the plan
    const saved = ok(call('plan', { intent: plan.intent, input: { kind: 'csv', text: `\ufeff${text.replace(/\n/g, '\r\n')}` } }));
    expect(saved.input.sha256).toBe(plan.input.sha256);
    expect(plan.input.sha256).toBe(sha(text));
  });
});

describe('the worker and its client (review of #19)', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules(); });

  it('the worker answers every request, a trap included', async () => {
    const posted: unknown[] = [];
    vi.stubGlobal('self', { postMessage: (m: unknown) => posted.push(m) });
    await import('../src/workflow/worker');
    const handle = (globalThis as unknown as { self: { onmessage: (e: { data: unknown }) => Promise<void> } }).self.onmessage;
    await handle({ data: { id: 1, op: 'interpret', request: { text: 'z A do B' } } });
    await handle({ data: { id: 2, op: 'nope', request: {} } });
    expect((posted[0] as { id: number; envelope: { ok: boolean } }).envelope.ok).toBe(true);
    expect(posted[1]).toMatchObject({ id: 2, failed: expect.any(String) });
  });

  it('the client rejects a failed request, and answers on this thread once the worker dies', async () => {
    let last: FakeWorker | null = null;
    class FakeWorker {
      onmessage: ((e: { data: unknown }) => void) | null = null;
      onerror: ((e: { preventDefault(): void }) => void) | null = null;
      terminated = false;
      constructor() { last = this; }
      postMessage(m: { id: number; op: string }) {
        queueMicrotask(() => {
          if (m.op === 'search') this.onmessage?.({ data: { id: m.id, envelope: { ok: true, result: 'fine' } } });
          else if (m.op === 'run') this.onmessage?.({ data: { id: m.id, failed: 'unreachable executed' } });
        });
      }
      terminate() { this.terminated = true; }
    }
    vi.stubGlobal('Worker', FakeWorker);
    const c = createClient();
    expect(c.where).toBe('worker');
    expect(await c.call('search', {})).toEqual({ ok: true, result: 'fine' });
    await expect(c.call('run', {} as never)).rejects.toThrow('the kernel failed: unreachable executed');
    const waiting = c.call('plan', {} as never);
    last!.onerror?.({ preventDefault() {} });
    expect(await waiting).toMatchObject({ ok: false, error: { reason: 'worker_failed' } });
    expect(c.where).toBe('main thread');
    expect((await c.call('interpret', { text: 'z A do B' })).ok).toBe(true);
    c.close();
    expect(last!.terminated).toBe(true);
  });
});

describe('the route', () => {
  it('#/workflow opens the screen with its query; a deeper path does not', () => {
    expect(parseRoute('#/workflow?text=x')).toMatchObject({ view: 'workflow', query: 'text=x' });
    expect(parseRoute('#/workflow')).toMatchObject({ view: 'workflow', query: '' });
    expect(parseRoute('#/workflow/x').view).toBe('browse');
  });
});

describe('derived and linked', () => {
  const manifest = JSON.parse(readFileSync('public/capabilities.json', 'utf8')) as { capabilities: { id: string; title: string; contract_version: number }[] };

  it('the manifest lists the workflow tools and every step that runs alone, titled by the catalogue', () => {
    const ids = manifest.capabilities.map((c) => c.id);
    for (const id of ['search', 'interpret', 'plan', 'run']) expect(ids).toContain(`algoglyph.workflow.${id}`);
    for (const s of cat.steps) {
      const alone = s.inputs.length === 1 && !s.inputs[0].many;
      const c = manifest.capabilities.find((x) => x.id === s.id);
      expect(Boolean(c), s.id).toBe(alone);
      if (c) expect([c.title, c.contract_version]).toEqual([s.label, s.version]);
    }
  });

  it('every plate a step links to is a live entry of the catalogue', () => {
    for (const s of cat.steps.filter((x) => x.plate)) {
      // its own folder's README (ADR 0021), else its file in catalogue/entries
      const folder = `algorithms/${s.plate}/README.md`;
      const file = existsSync(folder) ? folder : `catalogue/entries/${s.plate}.md`;
      expect(existsSync(file), file).toBe(true);
      expect(readFileSync(file, 'utf8')).toMatch(/^status: live$/m);
    }
  });

  it('the run carries the plan identity and per-node outputs typed by the catalogue', () => {
    const run: RunResult = runOf(planOf(true));
    for (const n of run.nodes) {
      const step = cat.steps.find((s) => s.id === n.step)!;
      expect(Object.keys(n.outputs)).toEqual([step.outputs[0].id]);
    }
  });
});
