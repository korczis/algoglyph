// Overlap-add convolution against references of its own: the reference cases proved in Lean, random signals and
// filters against the sum that defines the convolution, planted mutations the independent oracle must name, the
// trace's view, and the plate's values and counted products.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { convolved, type OverlapAddInput } from '../../../src/contract/overlap-add-convolution.mjs';
import { view } from '../../../src/contract/views/convolved-blocks';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { costOf, kernel, overlapAdd, plainly } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'overlap-add-convolution';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: OverlapAddInput; expect: { values: number[] } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['convolution-from-the-definition'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: OverlapAddInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: OverlapAddInput = { samples: [1, 2, 3, 4, 5, 6, 7], taps: [1, 0, 2], size: 8 };
/** What the script itself says to a request that no precondition has stopped. */
const alone = async (input: unknown) => {
  const env = await lab.ask({ op: 'eval', script: `${text('algorithm.rhai')}\nrun(input)`, scope: { input } });
  return env.ok ? '' : env.error.message;
};

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(Math.ceil(c.input.samples.length / (c.input.size - c.input.taps.length + 1)));
    });
  }

  it('agrees with the definition on random signals, filters and transforms', async () => {
    const rnd = mulberry32(4);
    for (let t = 0; t < 8; t++) {
      const taps = Array.from({ length: 1 + Math.floor(40 * rnd()) }, () => 2 * rnd() - 1);
      await onDisk({ samples: Array.from({ length: 1 + Math.floor(300 * rnd()) }, () => 2000 * rnd() - 1000), taps, size: 2 ** (Math.ceil(Math.log2(2 * taps.length)) + (t % 2)) });
    }
  });

  it('refuses what its preconditions exclude, and so does the script', async () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof OverlapAddInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }]) expect(failing(over)).toEqual(['samples-to-convolve']);
    for (const over of [{ taps: [] }, { size: 6 }, { size: 4 }, { size: 2048 }, { size: '8' }]) expect(failing(over)).toEqual(['taps-with-room-in-the-transform']);
    expect(await alone({ ...EX, size: 6 })).toMatch(/power of two/);
    expect(await alone({ ...EX, size: 4 })).toMatch(/twice as long/);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['values[from + i] += y[i] / size;', 'values[from + i] = y[i] / size;', 'values-of-the-whole-convolution'],
      ['from += hop;', 'from += hop - 1;', 'values-of-the-whole-convolution'],
      ['X.re[k] * H.re[k] - X.im[k] * H.im[k]', 'X.re[k] * H.re[k] + X.im[k] * H.im[k]', 'values-of-the-whole-convolution'],
      ['tail: values[from]', 'tail: 0.0', 'blocks-with-their-tails'],
      ['added: y[0] / size', 'added: y[0]', 'blocks-with-their-tails'],
    ];
    for (const [find, replace, property] of planted) {
      const loud = await judged(mutate(text('algorithm.rhai'), [{ find, replace }]), EX);
      expect(loud.ownCheck === true, find).toBe(false);
      const e = await judged(mutate(text('algorithm.rhai'), [{ find, replace }, mute]), EX);
      expect(e.ownCheck, find).toBe(true);
      expect(e.verdict!.violations.map((v) => v.property), find).toContain(property);
    }
  });

  it('refuses a case or an answer that is not what it says', () => {
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, size: 5 } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { values: [1] } })).toMatch(/the definition gives/);
    const right = { values: [1, 3, 2], steps: [{ block: 0, from: 0, taken: 2, tail: 0, added: 1 }] };
    const judge = (over: object) => oracle.judge({ samples: [1, 2], taps: [1, 1], size: 4 }, { ...right, ...over }, ['values-of-the-whole-convolution', 'blocks-with-their-tails']).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ values: [1, 3] })).toMatch(/2 values/);
    expect(judge({ values: [1, 3, 3] })).toMatch(/value 2 is 3/);
    expect(judge({ steps: [] })).toMatch(/0 blocks/);
    expect(judge({ steps: [{ ...right.steps[0], tail: 'x' }] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], taken: 1 }] })).toMatch(/takes 1 samples/);
    expect(judge({ steps: [{ ...right.steps[0], added: 2 }] })).toMatch(/finds 0 and adds 2/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['convolved-blocks'];
  const frames = [{ block: 0, from: 0, taken: 3, tail: 0, added: 1 }, { block: 1, from: 3, taken: 1, tail: 3, added: 4 }];
  it('is one frame a block, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], from: 0.5 }])).toThrow(/trace step 0/);
  });

  it('draws the blocks shown, and says each in words', () => {
    const input = { samples: [1, -2, 3, 4], taps: [1, 1], size: 4 };
    expect(view.svg(input, frames, 1).match(/data-block/g)).toHaveLength(1);
    expect(view.svg(input, frames, 9).match(/<rect/g)).toHaveLength(8);
    expect(view.svg({ samples: ['<b>'], taps: 'x' }, frames, 2)).not.toMatch(/<b>|NaN/);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Block 2 of 2: 1 of the samples, from place 3. The tail left 3.0000 there, the block adds 4.0000.');
    expect(view.caption([], 0, 'step')).toBe('No block convolved yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 blocks in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('convolves as the definition says, both ways', () => {
    const rnd = mulberry32(7);
    const input = { samples: Array.from({ length: 200 }, () => 2 * rnd() - 1), taps: Array.from({ length: 21 }, () => 2 * rnd() - 1) };
    const m = new Meter();
    const fast = overlapAdd(input.samples, input.taps, 64, m);
    const slow = plainly(input.samples, input.taps);
    expect(fast).toHaveLength(220);
    fast.forEach((v, n) => { expect(v).toBeCloseTo(convolved(input, n), 12); expect(slow[n]).toBeCloseTo(v, 12); });
    // 200 samples in blocks of 44 are five, and the filter is transformed once
    expect(m.get(MUL)).toBeCloseTo(5 * 44 * costOf(64, 21) + 2 * 64 * 6, 6);
  });

  it('counts the products of the formula and saves most of them when the echo is long', () => {
    for (const over of [{}, { taps: 8, times: '2' }, { taps: 1024, times: '16' }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Products a sample in blocks (counted)')).toBeCloseTo(read(v, 'By the formula'), 1);
      expect(read(v, 'Largest difference of a value')).toBeLessThan(1e-12);
    }
    expect(read(last({ taps: 1024 }), 'Fewer by')).toBeGreaterThan(8);
    expect(read(last({ taps: 8, times: '2' }), 'Fewer by')).toBeLessThan(1);
  });
});
