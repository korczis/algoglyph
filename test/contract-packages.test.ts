// Every contracted package, generically (ADR 0032): its reference cases on the real lab runtime
// pass the independent oracle and its own check(); its declared walk edit is named by the oracle;
// the lying-check() variant is still refused. Nothing here is written per algorithm.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../src/contract/run';
import { ORACLES } from '../src/contract/registry.mjs';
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
