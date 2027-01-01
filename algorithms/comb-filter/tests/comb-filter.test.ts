// The comb filter against references of its own: the reference cases proved in Lean, random signals against the
// closed answer to a click, a comb undone by another, planted mutations the independent oracle must name, the
// trace's view, and the plate's tones against the strength the two gains give.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { echoed, type CombInput, type CombStep } from '../../../src/contract/comb-filter.mjs';
import { view } from '../../../src/contract/views/comb-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { comb, kernel, measured, strength } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'comb-filter';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: CombInput; expect: { delay: number; forward_of: number[]; back_of: number[]; samples: number[]; nums: number[]; dens: number[] } };
type Out = { steps: CombStep[]; peak: number };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['echoes-added-up'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: CombInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: CombInput = { samples: [16, 0, 0, 0, 0, 0], forward: 0.25, back: 0.5, delay: 2 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with the added echoes on random signals, and another comb undoes it', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 8; t++) {
      const input = { samples: Array.from({ length: 1 + Math.floor(300 * rnd()) }, () => 2 * rnd() - 1), forward: 1.8 * rnd() - 0.9, back: 1.8 * rnd() - 0.9, delay: 1 + Math.floor(40 * rnd()) };
      const out = (await onDisk(input)).output as Out;
      const again = (await onDisk({ samples: out.steps.map((s) => s.value), forward: -input.back, back: -input.forward, delay: input.delay })).output as Out;
      again.steps.forEach((s, n) => expect(s.value).toBeCloseTo(input.samples[n], 9));
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof CombInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['samples-to-comb']);
    for (const over of [{ forward: 1.1 }, { back: 1 }, { delay: 0 }, { delay: 1.5 }, { delay: 1025 }]) expect(failing(over)).toEqual(['two-gains-and-a-line']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['line[place] = fed;', 'line[place] = x;', 'sum-of-the-echoes'],
      ['let fed = x + input.back * end;', 'let fed = x - input.back * end;', 'sum-of-the-echoes'],
      ['let place = n % input.delay;', 'let place = 0;', 'sum-of-the-echoes'],
      ['fed: fed, value', 'fed: x, value', 'sum-of-the-echoes'],
      ['peak: peak }', 'peak: 0.0 }', 'peak-is-the-loudest'],
    ];
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, back: 2 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, delay: 3 } })).toMatch(/another filter/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, nums: [1] } })).toMatch(/the echoes add up/);
    const right = { steps: [{ n: 0, end: 0, fed: 4, value: 4 }], peak: 4 };
    const judge = (over: object) => oracle.judge({ samples: [4], forward: 0.5, back: 0.5, delay: 1 }, { ...right, ...over }, ['sum-of-the-echoes', 'peak-is-the-loudest']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: [] })).toMatch(/0 steps/);
    expect(judge({ steps: [{ ...right.steps[0], end: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], value: 1 }] })).toMatch(/the echoes add up to 4/);
    expect(judge({ steps: [{ ...right.steps[0], fed: 5 }] })).toMatch(/leaves the line/);
    expect(judge({ peak: 3 })).toMatch(/peak is 3/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['comb-samples'];
  const frames = [{ n: 0, end: 0, fed: 4, value: 4 }, { n: 1, end: 4, fed: 2, value: -3 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], fed: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const input = { samples: [4, 0] };
    expect(view.svg(input, frames, 1).match(/data-sample/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<rect/g)).toHaveLength(4);
    expect(view.svg({ samples: ['<b>'] }, frames, 2)).not.toMatch(/<b>/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: 4.0000 leaves the line, 2.0000 is fed in, -3.0000 goes out.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('filters as the oracle adds up', () => {
    const rnd = mulberry32(7);
    const input = { samples: Array.from({ length: 200 }, () => 2 * rnd() - 1), forward: 0.4, back: -0.7, delay: 6 };
    const m = new Meter();
    const y = comb(input.samples, input.forward, input.back, input.delay, m);
    echoed(input).forEach((v, n) => expect(y[n]).toBeCloseTo(v, 12));
    expect(m.get(MUL)).toBe(400);
  });

  it('makes the tones as strong as the two gains say, the strongest and the weakest too', () => {
    expect(strength(0.5, 1, 0, 1)).toBeCloseTo(0, 12);
    expect(measured(0, 0, 0.5, 3)).toBeCloseTo(2, 4);
    for (const over of [{}, { forward: 1, back: 0 }, { back: -0.7 }, { forward: -0.7 }, { forward: 0.5, back: -0.95, delay: 1 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Strongest tone (measured)')).toBeCloseTo(read(v, 'By the two gains'), 3);
      expect(read(v, 'Weakest tone (measured)')).toBeCloseTo(read(v, 'Weakest by the two gains'), 3);
      expect(read(v, 'Largest miss of a tone')).toBeLessThan(2e-4);
    }
  });
});
