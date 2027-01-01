// Filtering both ways against references of its own: the reference cases proved in Lean, turned recordings, planted
// mutations the independent oracle must name, the trace's view, and the plate's bump and tone.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { carried, onePass, thereAndBack, type FiltfiltInput, type FiltfiltStep } from '../../../src/contract/zero-phase-filtfilt.mjs';
import { view } from '../../../src/contract/views/both-passes-samples';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { bothWays, flatRow, kernel, onceThrough } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'zero-phase-filtfilt';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: FiltfiltInput; expect: { sections_of: number[]; settled_of: number; samples: number[]; forwards: number[]; forward_dens: number[]; values: number[]; value_dens: number[] } };
type Out = { steps: FiltfiltStep[]; energy: number };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['plain-form-twice'];
const PROPS = ['same-pass-from-both-ends', 'first-pass-energy'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: FiltfiltInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: FiltfiltInput = { samples: [2, 0, 5, 8, 1], sections: [[0.5, 0.25, 0, -0.5, 0.25], [1, 0, 0.5, 0.25, 0]], settled: true };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved values and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/expected/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('treats past and future alike: one recording against another filtered is the other against the one', async () => {
    const rnd = mulberry32(7);
    const some = () => Array.from({ length: 40 }, () => 2 * rnd() - 1);
    const [u, v] = [some(), some()];
    const sections = flatRow(0.1, 2);
    const filtered = async (samples: number[]) => ((await onDisk({ samples, sections, settled: false })).output as Out).steps.map((s) => s.value);
    const dot = (a: number[], b: number[]) => a.reduce((s, w, n) => s + w * b[n], 0);
    expect(dot(u, await filtered(v))).toBeCloseTo(dot(v, await filtered(u)), 10);
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof FiltfiltInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const over of [{ samples: [] }, { samples: 'x' }, { samples: [2e6] }, { settled: 1 }]) expect(failing(over)).toEqual(['recording-to-filter']);
    for (const over of [{ sections: [] }, { sections: [[1, 0, 0, 0]] }, { sections: [[1, 0, 0, -1, 0]] }, { sections: [[1, 0, 0, 0, 1]] }, { sections: [[2000, 0, 0, 0, 0]] }]) expect(failing(over)).toEqual(['sections-that-settle']);
  });

  it('the script itself refuses an empty recording, a short section and one that never settles', async () => {
    for (const [over, why] of [[{ samples: [] }, /no samples/], [{ sections: [[1, 0]] }, /five numbers/], [{ sections: [[1, 0, 0, -1, 0]] }, /does not settle/]] as const) {
      // past the preconditions, which would refuse these inputs first
      const said = await lab.ask({ op: 'eval', script: `${text('algorithm.rhai')}\nrun(parse_json(\`${JSON.stringify({ ...EX, ...over })}\`))` });
      expect(said.ok).toBe(false);
      expect(JSON.stringify(said)).toMatch(why);
    }
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let n = count - 1 - m;', 'let n = m;', 'same-pass-from-both-ends'],
      ['one = s[1] * y - s[3] * z + two;', 'one = s[1] * y - s[3] * z;', 'same-pass-from-both-ends'],
      ['let base = if input.settled { line[0] } else { 0.0 };', 'let base = 0.0;', 'same-pass-from-both-ends'],
      ['let base = if input.settled { forward[count - 1] } else { 0.0 };', 'let base = 0.0;', 'same-pass-from-both-ends'],
      ['energy += v * v;', 'energy += v;', 'first-pass-energy'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, samples: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, settled_of: 1 } })).toMatch(/another filter/);
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/the plain filter gives/);
    const input = { samples: [8, 0], sections: [[0.5, 0, 0, -0.5, 0]], settled: false };
    expect(onePass(input.samples, input.sections, false)).toEqual({ y: [4, 2], slack: expect.closeTo(1.5e-11, 18) });
    // a slip of one in the sum of the section is halved once in two samples; the section itself gives 0.5 and 0.25
    expect(carried(input.sections, 2)).toEqual({ each: [1.5], whole: 0.75 });
    expect(thereAndBack(input)).toEqual({ forward: [4, 2], value: [2.5, 1], slack: { forward: expect.closeTo(1.5e-11, 18), value: expect.closeTo(1.9875e-11, 18) } });
    const right = { steps: [{ n: 0, forward: 4, value: 2.5 }, { n: 1, forward: 2, value: 1 }], energy: 20 };
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    expect(judge({})).toBe('');
    expect(judge({ steps: undefined })).toMatch(/undefined steps for 2/);
    expect(judge({ steps: [{ ...right.steps[0], value: 'x' }, right.steps[1]] })).toMatch(/step 0/);
    expect(judge({ steps: [{ ...right.steps[0], n: 1 }, right.steps[1]] })).toMatch(/says it is sample 1/);
    expect(judge({ steps: [{ ...right.steps[0], value: 3 }, right.steps[1]] })).toMatch(/value is 3, the plain filter gives 2.5.*share 24/);
    expect(judge({ energy: 21 })).toMatch(/an energy of 21, the forward pass has 20/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['both-passes-samples'];
  const frames = [{ n: 0, forward: 4, value: 2.5 }, { n: 1, forward: -2, value: 1 }];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], value: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws both passes before what came in, and says each sample in words', () => {
    const svg = view.svg({ samples: [8, 0] }, frames, 1);
    expect(svg.match(/data-pass/g)).toHaveLength(2);
    expect(svg.match(/<rect/g)).toHaveLength(6);
    expect(view.svg({}, frames, 9).match(/<rect/g)).toHaveLength(4);
    expect(view.svg(null, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 2: -2.0000 after one pass, 1.0000 after both.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 samples in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params) => recordAll(kernel.run({ ...base, ...over }, 1, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('filters as the oracle does', () => {
    const m = new Meter();
    for (const settled of [true, false]) {
      const got = bothWays(EX.samples, EX.sections, settled, m);
      const want = thereAndBack({ ...EX, settled });
      want.forward.forEach((v, n) => expect(got.once[n]).toBeCloseTo(v, 12));
      want.value.forEach((v, n) => expect(got.both[n]).toBeCloseTo(v, 12));
    }
    expect(m.get(MUL)).toBe(200);
    onceThrough([3, 3, 3], flatRow(0.1, 3), true).forEach((v) => expect(v).toBeCloseTo(3, 12));
  });

  it('brings the bump back, squares the strength, and keeps the ends only when settled', () => {
    for (const over of [{}, { edge: 0.02, sections: 4 }, { edge: 0.2, sections: 1 }] as Params[]) {
      const v = last(over);
      expect(read(v, 'A bump comes late after one pass')).toBeGreaterThan(0.5);
      expect(read(v, 'A bump comes late after both')).toBeLessThan(0.01);
      expect(read(v, 'Tone at the edge after both')).toBeCloseTo(0.5, 3);
      expect(read(v, 'Square of its strength after one')).toBeCloseTo(0.5, 3);
      expect(read(v, 'Largest miss at an end')).toBeLessThan(0.02);
      expect(read(last({ ...over, settled: false }), 'Largest miss at an end')).toBeGreaterThan(0.1);
    }
  });
});
