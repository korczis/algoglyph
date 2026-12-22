// The Rhai packages of the graph batch IR-graphs-01 (ADR 0020) agree with the kernels their
// plates play. Each algorithms/<id>/algorithm.rhai is installed from its file into the lab module
// (the WebAssembly runtime every interface shares, ADR 0015) and run on its reference request and
// on graphs of every input shape its kernel declares, each given to the package as the kernel's
// own edge list. The kernel is traced through the graph engine on the same graph, and the package
// must return the same result and examine as many edges (the plate's Scans readout). Every run
// also passes the package's own `fn check`, and a planted lie is refused by it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { build, makeGraph, type Graph, type Shape } from '../src/engines/graph/graph';
import { trace, type GraphKernel } from '../src/engines/graph/trace';
import { testClient } from './support/lab';

const kernels = import.meta.glob<GraphKernel>('../src/kernels/graph/[!_]*.ts',
  { import: 'kernel', eager: true });
const kernelOf = (id: string): GraphKernel => {
  const k = kernels[`../src/kernels/graph/${id}.ts`];
  if (!k) throw new Error(`no graph kernel ${id}`);
  return k;
};

const lab = testClient();

type Request = Record<string, unknown> & { vertices: number; edges: number[][] };
type Output = Record<string, unknown>;

/** Install algorithms/<id>/algorithm.rhai from its file. */
async function install(id: string): Promise<void> {
  const source = readFileSync(`algorithms/${id}/algorithm.rhai`, 'utf8');
  const env = await lab.ask({ op: 'install', name: `graphs-${id}`, source });
  if (!env.ok) throw new Error(`${id}: ${env.error.message}`);
}

/** Run the installed package with its own check, which must hold. */
async function invoke(id: string, request: Request): Promise<Output> {
  const env = await lab.ask({ op: 'invoke', id: `user.graphs-${id}`, input: request, check: true });
  if (!env.ok) throw new Error(`${id}: ${env.error.message}`);
  const { output, check } = env.result as { output: Output; check: boolean | null };
  expect(check, `${id}: fn check`).toBe(true);
  return output;
}

/** A Rhai cell over the package's source, with `request` and `output` bound in its scope. */
async function evaluate<T>(id: string, expr: string, scope: Record<string, unknown> = {}): Promise<T> {
  const source = readFileSync(`algorithms/${id}/algorithm.rhai`, 'utf8');
  const env = await lab.ask({ op: 'eval', script: `${source}\n${expr}`, scope });
  if (!env.ok) throw new Error(`${id}: ${env.error.message}`);
  return (env.result as { value: T }).value;
}

/** The package's own `fn check` on a result it did not compute. */
const checks = (id: string, request: Request, output: Output) =>
  evaluate<boolean>(id, 'check(request, output)', { request, output });

/** The reference request of a package, from its fn example(). */
const example = (id: string) => evaluate<Request>(id, 'example()');

/** The graph engine's graph of a request: the kernel walks its edges in the listed order. */
function graphOf(r: Request, directed: boolean): Graph {
  const zeros = Array.from({ length: r.vertices }, () => 0);
  return build('random', zeros, zeros.slice(), r.edges.map(([u, v]) => [u, v, 1]), directed);
}

/** A request on a generated graph of the kernel's input shape, in the kernel's own edge order. */
function requestOf(g: Graph, extra: Record<string, unknown>): Request {
  return { vertices: g.n, edges: g.eu.map((u, e) => [u, g.ev[e]]), ...extra };
}

const run = <R>(id: string, g: Graph, s: number, p: Record<string, boolean> = {}) => {
  const t = trace(kernelOf(id) as GraphKernel<R>, g, { s, t: 0, p });
  expect(t.truncated, `${id}: the kernel's trace is complete`).toBe(false);
  return { result: t.result as R, scans: t.counts.scans };
};

/** Graphs of every shape the kernel reads, at two sizes and two seeds. */
function* graphs(id: string, sizes: number[]): Generator<Graph> {
  for (const shape of kernelOf(id).inputs as Shape[]) {
    for (const n of sizes) for (const seed of [3, 17]) yield makeGraph(shape, n, seed);
  }
}

describe('IR-graphs-01: each Rhai package agrees with its graph kernel', () => {
  it('depth-first-search: the same entry and finish times, parents, back edges and scans', async () => {
    await install('depth-first-search');
    const ref = await example('depth-first-search');
    const cases: Request[] = [ref, { ...ref, directed: false }];
    for (const g of graphs('depth-first-search', [12, 60])) cases.push(requestOf(g, { directed: g.directed, start: g.s }));
    for (const r of cases) {
      const out = await invoke('depth-first-search', r);
      const k = run<{ pre: number[]; post: number[]; parent: number[]; back: number }>(
        'depth-first-search', graphOf(r, r.directed as boolean), r.start as number);
      expect(out.pre).toEqual(k.result.pre);
      expect(out.post).toEqual(k.result.post);
      expect(out.parent).toEqual(k.result.parent);
      expect(out.back).toBe(k.result.back);
      expect(out.scans).toBe(k.scans);
    }
  });

  it('connected-components: the same labels and scans', async () => {
    await install('connected-components');
    const cases: Request[] = [await example('connected-components')];
    for (const g of graphs('connected-components', [12, 80])) cases.push(requestOf(g, {}));
    for (const r of cases) {
      const out = await invoke('connected-components', r);
      const k = run<{ comp: number[] }>('connected-components', graphOf(r, false), 0);
      expect(out.comp).toEqual(k.result.comp);
      expect(out.scans).toBe(k.scans);
    }
  });

  it('bridges: the same bridges, trees and scans', async () => {
    await install('bridges');
    const cases: Request[] = [await example('bridges')];
    for (const g of graphs('bridges', [10, 50])) cases.push(requestOf(g, { start: g.s }));
    for (const r of cases) {
      const out = await invoke('bridges', r);
      const k = run<{ bridge: boolean[]; roots: number }>('bridges', graphOf(r, false), r.start as number);
      expect(out.bridge).toEqual(k.result.bridge);
      expect(out.roots).toBe(k.result.roots);
      expect(out.scans).toBe(k.scans);
    }
    const ref = await example('bridges');
    expect((await invoke('bridges', ref)).bridges).toEqual([3, 7, 8]);
  });

  it('articulation-points: the same cut vertices, blocks and scans', async () => {
    await install('articulation-points');
    const cases: Request[] = [await example('articulation-points')];
    for (const g of graphs('articulation-points', [10, 50])) cases.push(requestOf(g, { start: g.s }));
    for (const r of cases) {
      const out = await invoke('articulation-points', r);
      const k = run<{ cut: boolean[]; block: number[] }>('articulation-points', graphOf(r, false), r.start as number);
      expect(out.cut).toEqual(k.result.cut);
      expect(out.block).toEqual(k.result.block);
      expect(out.scans).toBe(k.scans);
    }
    const ref = await example('articulation-points');
    expect((await invoke('articulation-points', ref)).points).toEqual([2, 3, 5]);
  });

  it('euler-tour: the same tour, the same edges, every edge once', async () => {
    await install('euler-tour');
    const ref = await example('euler-tour');
    const odd: Request = { vertices: 5, start: 1, edges: [[0, 1], [1, 2], [2, 0], [2, 3], [3, 4], [4, 2], [0, 3]] };
    const cases: Request[] = [ref, odd, { ...odd, start: 0 }];
    for (const g of graphs('euler-tour', [8, 40])) cases.push(requestOf(g, { start: g.s }));
    for (const r of cases) {
      const out = await invoke('euler-tour', r);
      const k = run<{ tour: number[]; edges: number[] }>('euler-tour', graphOf(r, false), r.start as number);
      expect(out.tour).toEqual(k.result.tour);
      expect(out.edges).toEqual(k.result.edges);
      expect(out.scans).toBe(k.scans);
    }
    const closed = await invoke('euler-tour', ref);
    expect(closed.closed && closed.covers && closed.trail).toBe(true);
    const open = await invoke('euler-tour', { ...odd, start: 0 });
    expect(open.trail && open.covers && !open.closed).toBe(true);
  });

  it('hamilton-path: the same path or the same verdict, pruned and plain', async () => {
    await install('hamilton-path');
    const ref = await example('hamilton-path');
    const cases: Request[] = [ref, { vertices: 5, prune: true, max_steps: 200000, edges: [[0, 1], [0, 2], [0, 3], [0, 4]] }];
    for (const g of graphs('hamilton-path', [6, 12])) {
      for (const prune of [true, false]) cases.push(requestOf(g, { prune, max_steps: 200000 }));
    }
    for (const r of cases) {
      const out = await invoke('hamilton-path', r);
      const k = run<{ path: number[] | null; edges: number[] }>('hamilton-path', graphOf(r, false), 0, { prune: r.prune as boolean });
      expect(out.status).not.toBe('stopped');
      expect(out.path).toEqual(k.result.path ?? []);
      expect(out.edges).toEqual(k.result.edges);
    }
    expect((await invoke('hamilton-path', cases[1])).status).toBe('none');
    const bounded = await invoke('hamilton-path', { ...ref, prune: false, max_steps: 3 });
    expect(bounded.status).toBe('stopped');
  });

  it('ownership-cycles: the same cycles, in the same order, and the same verdict', async () => {
    await install('ownership-cycles');
    const cases: Request[] = [await example('ownership-cycles')];
    for (const g of graphs('ownership-cycles', [12, 60])) cases.push(requestOf(g, {}));
    for (const r of cases) {
      const out = await invoke('ownership-cycles', r);
      const k = run<{ cycles: number[][]; edges: number[][] }>('ownership-cycles', graphOf(r, true), 0);
      expect(out.cycles).toEqual(k.result.cycles);
      expect(out.edges).toEqual(k.result.edges);
      expect(out.scans).toBe(k.scans);
    }
  });
});

describe('IR-graphs-01: each fn check refuses a planted lie', () => {
  it('refuses a wrong answer in every package', async () => {
    const lies: [string, (o: Output) => Output][] = [
      ['depth-first-search', (o) => ({ ...o, back: (o.back as number) + 1 })],
      ['connected-components', (o) => ({ ...o, comp: (o.comp as number[]).map(() => 0), count: 1, sizes: [10], largest: 10 })],
      ['bridges', (o) => ({ ...o, bridge: (o.bridge as boolean[]).map((b, i) => (i === 0 ? true : b)), bridges: [0, ...(o.bridges as number[])], count: (o.count as number) + 1 })],
      ['articulation-points', (o) => ({ ...o, cut: (o.cut as boolean[]).map((c, v) => (v === 0 ? true : c)), points: [0, ...(o.points as number[])], count: (o.count as number) + 1 })],
      ['euler-tour', (o) => ({ ...o, edges: [...(o.edges as number[])].reverse() })],
      ['hamilton-path', (o) => ({ ...o, path: [...(o.path as number[])].reverse() })],
      ['ownership-cycles', (o) => ({ ...o, acyclic: true, cycles: [], edges: [], count: 0, on_cycle: [] })],
    ];
    for (const [id, lie] of lies) {
      await install(id);
      const r = await example(id);
      const out = await invoke(id, r);
      expect(await checks(id, r, out), `${id}: its own result`).toBe(true);
      expect(await checks(id, r, lie(out)), `${id}: a planted lie`).toBe(false);
    }
  });
});
