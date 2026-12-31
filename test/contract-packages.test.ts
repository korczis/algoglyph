// Every contracted package, generically (ADR 0032): its reference cases on the real lab runtime
// pass the independent oracle and its own check(); its declared walk edit is named by the oracle;
// the lying-check() variant is still refused; its own example, taken through the panel's fields, runs,
// every step is told by its caption, and the walk edit is named on it, as the browser gate walks it. Nothing here is written per algorithm.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../src/contract/run';
import { ORACLES } from '../src/contract/registry.mjs';
import { drawn, viewFor } from '../src/contract/views';
import { fieldText, fieldValue } from '../src/ide/input-field';
// @ts-ignore -- plain ESM shared with the browser gate
import { tells } from '../scripts/lib/audit-contract.mjs';
// @ts-expect-error -- plain ESM shared with the node tooling
import { contractedIds, walkPlan } from '../scripts/lib/contract.mjs';
import { testClient } from './support/lab';

const ROOT = resolve(__dirname, '..');
const text = (p: string) => readFileSync(resolve(ROOT, p), 'utf8');
const lab = testClient();

for (const id of contractedIds(ROOT) as string[]) {
  describe(`contracted package ${id}`, () => {
    const contract = JSON.parse(text(`algorithms/${id}/contract.json`)) as Contract;
    const source = text(`algorithms/${id}/algorithm.rhai`);
    const cases = JSON.parse(text(`algorithms/${id}/cases.json`)).cases as { id: string; input: unknown; expect: unknown }[];
    const oracle = ORACLES[contract.registry.oracle];
    for (const c of cases) {
      it(`case ${c.id}: matches the expectation, the oracle holds and its own check passes`, async () => {
        const e = await evaluate(lab, contract, source, c.input);
        expect(e.status, e.message ?? '').toBe('ok');
        expect(oracle.matchesCase(c, e.output)).toBeNull();
        expect(e.verdict).toEqual({ ok: true, violations: [] });
        expect(e.ownCheck).toBe(true);
        expect(e.frameError).toBeNull();
      });
    }
    it('its own example, read back from the fields of the panel, runs, and every step is told by its caption', async () => {
      const env = await lab.ask({ op: 'eval', script: `${source}\nexample()`, scope: {} });
      if (!env.ok) throw new Error(env.error.message);
      const example = (env.result as { value: Record<string, unknown> }).value;
      const typed = Object.fromEntries(Object.entries(example).map(([k, v]) => [k, fieldValue(v, fieldText(v, v))]));
      expect(typed).toEqual(example);
      const e = await evaluate(lab, contract, source, typed);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      const plan = walkPlan(ROOT, id);
      const edited = await evaluate(lab, contract, mutate(source, [plan.walk.edit]), typed);
      expect(edited.verdict?.violations.map((v) => v.property) ?? [edited.message]).toContain(plan.walk.editViolates);
      const view = viewFor(contract.registry.adapter), n = e.frames.length, word = contract.declarations.contract.walk?.stepWord ?? '';
      const seen = [...new Set(Array.from({ length: Math.min(n, 60) }, (_, i) => (n <= 60 ? i + 1 : Math.round(((i + 1) * n) / 60))))];
      const mute = seen.map((k) => ({ k, picture: drawn(view, e, k, k, 'step', word) }))
        .filter(({ k, picture }) => 'error' in picture || !tells(picture.caption, word, k) || /undefined|NaN/.test(picture.caption + picture.svg));
      expect(seen.length).toBeGreaterThan(0);
      expect(mute.slice(0, 2)).toEqual([]);
    });
    it('its declared walk edit is named by the oracle, and the lying check() is still refused', async () => {
      const plan = walkPlan(ROOT, id);
      const input = cases[0].input;
      const edited = await evaluate(lab, contract, mutate(source, [plan.walk.edit]), plan.lie.input ?? input);
      expect(edited.status, edited.message ?? '').toBe('ok');
      expect(edited.verdict!.violations.map((v) => v.property)).toContain(plan.walk.editViolates);
      const lie = await evaluate(lab, contract, mutate(source, plan.lie.mutations), plan.lie.input ?? input);
      expect(lie.ownCheck).toBe(true);
      for (const p of plan.walk.lieViolates) expect(lie.verdict!.violations.map((v) => v.property)).toContain(p);
    });
  });
}

describe('a cross-package oracle (quicksort judged also by counting-sort, ADR 0032)', () => {
  const oracle = ORACLES['quicksort-reference'];
  const props = ['agrees-with-counting-sort'];
  const calls: [string, unknown][] = [];
  const ctx = { invoke: async (cap: string, req: unknown) => { calls.push([cap, req]); return { sorted: [...(req as { keys: number[] }).keys].sort((a, b) => a - b) }; } };
  it('calls the other capability with a request it can take, and accepts a correct sort', async () => {
    calls.length = 0;
    const v = await oracle.judgeAsync!({ keys: [3, -2, 3, 0] }, { sorted: [-2, 0, 3, 3] }, props, ctx);
    expect(v).toEqual({ ok: true, violations: [] });
    expect(calls).toEqual([['algoglyph.counting-sort', { range: 6, keys: [5, 0, 5, 2] }]]);
  });
  it('refuses a sort the other package contradicts', async () => {
    const v = await oracle.judgeAsync!({ keys: [3, 1, 2] }, { sorted: [1, 3, 2] }, props, ctx);
    expect(v.violations.map((x) => x.property)).toEqual(props);
  });
  it('is a violation, never a pass, with no runtime; the synchronous judge refuses to skip it', async () => {
    expect((await oracle.judgeAsync!({ keys: [2, 1] }, { sorted: [1, 2] }, props)).violations[0].message).toMatch(/no capability runtime/);
    expect(oracle.judge({ keys: [2, 1] }, { sorted: [1, 2] }, props).violations[0].message).toMatch(/judgeAsync/);
  });
  it('does not call when the key range exceeds counting-sort\'s limit, or there are no keys', async () => {
    calls.length = 0;
    expect((await oracle.judgeAsync!({ keys: [0, 5000] }, { sorted: [0, 5000] }, props, ctx)).ok).toBe(true);
    expect((await oracle.judgeAsync!({ keys: [] }, { sorted: [] }, props, ctx)).ok).toBe(true);
    expect(calls).toEqual([]);
  });
  it('really calls the counting-sort package on the lab runtime and agrees', async () => {
    const contract = JSON.parse(text('algorithms/quicksort/contract.json')) as Contract;
    const e = await evaluate(lab, contract, text('algorithms/quicksort/algorithm.rhai'), { keys: [9, -4, 9, 0, 7, -4] });
    expect(e.verdict).toEqual({ ok: true, violations: [] });
    expect(contract.registry.properties).toContain('agrees-with-counting-sort');
  });
});
