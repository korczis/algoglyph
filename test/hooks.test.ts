// Hooks (ADR 0041, rule project.modules-take-hooks): a reader's Rhai on a package's own events, run
// in the lab module as the IDE runs it. Every contracted package takes every shipped hook file; each
// hook is optional; a hook changes the request or the report and never what is judged.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Contract } from '../src/contract/run';
import { definitions, hookDriver, hookErrors, hookFiles, kindsOf, runHooked } from '../src/paper/hooks';
// @ts-expect-error -- plain ESM shared with the node tooling
import { contractedIds } from '../scripts/lib/contract.mjs';
import { testClient } from './support/lab';

const ROOT = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
const lab = testClient();
const pkg = (id: string) => ({
  contract: JSON.parse(text(`algorithms/${id}/contract.json`)) as Contract,
  source: text(`algorithms/${id}/algorithm.rhai`),
  input: JSON.parse(text(`algorithms/${id}/cases.json`)).cases.at(-1).input as Record<string, unknown>,
});
const topo = pkg('topological-sort');
const KINDS = ['enter', 'finish'];
const run = (hooks: string, input: unknown = topo.input) => runHooked(lab, topo.contract, topo.source, hooks, input);

describe('a hook file', () => {
  it('without hooks leaves the run as it is, with an empty report', async () => {
    const r = await run('');
    expect(r).toMatchObject({ ok: true, input: topo.input, report: {}, called: [], verdict: { ok: true } });
    expect(r.frames.length).toBeGreaterThan(0);
  });

  it('sees every event in order, and the events of one kind by name', async () => {
    const r = await run('fn start() { #{ all: [], entered: 0 } }\nfn on_event(e) { this.all.push(e.event); }\nfn on_enter(e) { this.entered += 1; }');
    const report = r.report as { all: string[]; entered: number };
    const rows = r.output!.events as { event: string }[];
    expect(report.all).toEqual(rows.map((e) => e.event));
    expect(report.entered).toBe(rows.filter((e) => e.event === 'enter').length);
    expect(kindsOf(rows)).toEqual(KINDS);
    expect(r.called).toEqual(['start', 'on_event', 'on_enter']);
  });

  it('before changes the request, after makes the report, and print is kept', async () => {
    const other = JSON.parse(text('algorithms/topological-sort/cases.json')).cases[0].input;
    const r = await run(`fn before(input) { ${JSON.stringify(other).replace(/\{/g, '#{')} }\nfn after(input, output) { print("seen"); #{ keys: output.keys().len() } }`);
    expect(r.input).toEqual(other);
    expect(r.report).toEqual({ keys: Object.keys(r.output!).length });
    expect(r.prints).toEqual(['seen']);
    expect(r.verdict).toEqual({ ok: true, violations: [] });
  });

  it('cannot change the answer that is judged', async () => {
    const r = await run('fn after(input, output) { for k in output.keys() { output[k] = (); } output }');
    expect(Object.values(r.report as object).every((v) => v === null)).toBe(true);
    expect(r.output!.events).not.toBeNull();
    expect(r.verdict).toEqual({ ok: true, violations: [] });
  });

  it('is refused with its reason: parameters, the algorithm\'s own name, a request out of bounds, a script error', async () => {
    expect((await run('fn before() { 1 }')).message).toMatch(/^fn before takes 1 param\w+, not 0$/);
    expect((await run('fn after(x) { x }')).message).toMatch(/^fn after takes 2 param\w+, not 1$/);
    expect((await run('fn run(input) { #{} }')).message).toContain("is the algorithm's own");
    expect((await run('fn before(input) { #{} }')).message).toMatch(/refuse/);
    expect((await run('fn on_event(e) { throw "stop"; }')).message).toContain('stop');
    expect(hookErrors('fn helper(a, b, c) { }')).toEqual([]);
  });

  it('for an event the run never had is noted, not refused', async () => {
    expect((await run('fn on_leave(e) { }')).notes).toEqual(['on_leave was never called: this run has the events enter, finish']);
    const sort = pkg('heapsort');
    expect((await runHooked(lab, sort.contract, sort.source, 'fn on_swap(e) { }', sort.input)).notes[0]).toContain('no named events, so use on_event');
  });

  it('reads definitions outside comments, and calls only what is there', () => {
    expect(definitions('// fn on_event(e)\n/* fn start() {} */ fn helper(a, b) { } fn start() { }')).toEqual([{ name: 'helper', arity: 2 }, { name: 'start', arity: 0 }]);
    expect(hookDriver('events', [])).not.toContain('for ag_event');
    expect(kindsOf(null)).toEqual([]);
    expect(kindsOf([{ x: 1 }, 3])).toEqual([]);
  });

  it('that loops for ever is stopped by the runtime', async () => {
    const r = await run('fn on_event(e) { loop { } }');
    expect(r.ok).toBe(false);
    expect(r.message).toMatch(/operations|limit/i);
  });
});

describe('every contracted package takes every general hook file', () => {
  for (const id of contractedIds(ROOT) as string[]) {
    it(id, async () => {
      const { contract, source, input } = pkg(id);
      const files = hookFiles(id);
      expect(files.map((f) => f.name)).toEqual(expect.arrayContaining(['count-events', 'first-and-last']));
      for (const f of files) {
        const r = await runHooked(lab, contract, source, await f.source(), input);
        expect(r.message, f.path).toBeNull();
        expect(r.verdict!.ok, f.path).toBe(true);
        if (f.name === 'count-events') expect((r.report as { total: number }).total).toBe((r.output![contract.declarations.contract.trace.path] as unknown[]).length);
      }
    });
  }
});
