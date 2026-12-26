// The Goertzel algorithm's package and plate against references of their own: the transform summed by
// its definition, the reference cases proved in Lean, planted mutations of the script the independent
// oracle must name, a flawed oracle case, the trace's view, and the plate on a reader's samples.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { direct as definition } from '../../../src/contract/goertzel-algorithm.mjs';
import { view } from '../../../src/contract/views/recursion-samples';
import { parseData, optionValue } from '../../../src/core/data';
import { ENTRIES } from '../../../src/core/catalogue';
import type { Params } from '../../../src/core/plate';
import { mulberry32 } from '../../../src/core/random';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import { dirichlet, direct, goertzel, kernel } from '../plate/signal';
import { testClient } from '../../../test/support/lab';
import { runChecked } from '../../../test/support/package';

const ID = 'goertzel-algorithm';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Req = { samples: number[]; sample_rate: number; frequency: number };
type Case = { id: string; input: Req; expect: { coefficient: number; power: number } };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['direct-transform'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const EX: Req = { samples: [3, 1, -4, 1, 5, -9, 2, 6], sample_rate: 8000, frequency: 1234.5 };

describe('goertzel-algorithm (algorithm.rhai)', () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved power and the oracle holds`, async () => {
      const e = await judged(text('algorithm.rhai'), c.input);
      expect(e.status, e.message ?? '').toBe('ok');
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).not.toBeNull();
      expect(e.verdict).toEqual({ ok: true, violations: [] });
      expect(e.ownCheck).toBe(true);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.samples.length);
    });
  }

  it('agrees with the definition from near 0 to near half the rate, at the longest block', async () => {
    const rnd = mulberry32(5);
    const samples = Array.from({ length: 512 }, () => 2e6 * (rnd() - 0.5));
    const most = 512 * samples.reduce((s, v) => s + v * v, 0);
    for (const part of [1e-9, 1e-6, 1e-3, 0.1, 0.25, 0.3333, 0.499, 0.499999999]) {
      const sample_rate = 1e9;
      const r = await runChecked(ID, { samples, sample_rate, frequency: part * sample_rate });
      expect(Math.abs((r.power as number) - definition(samples, 2 * Math.PI * part)) / most, `f = ${part} fs`).toBeLessThan(1e-9);
    }
  });

  it('reads the height and the share of a tone alone, wherever its phase starts', async () => {
    for (const ph of [0, 0.7, 2.9]) {
      const samples = Array.from({ length: 80 }, (_, n) => 3 * Math.sin((2 * Math.PI * n) / 8 + ph));
      const r = await runChecked(ID, { samples, sample_rate: 8000, frequency: 1000 });
      expect(r.amplitude as number).toBeCloseTo(3, 9);
      expect(r.share as number).toBeCloseTo(1, 9);
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof Req, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const samples of [undefined, [1], Array(513).fill(0), [1, 2e6], [1, 'x']]) expect(failing({ samples })).toEqual(['block-of-samples']);
    for (const over of [{ sample_rate: 0 }, { frequency: 4000 }, { frequency: 0 }]) expect(failing(over)).toEqual(['frequency-below-nyquist']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['+ s2 * s2 - c * s1 * s2, 0.0)', '+ s2 * s2, 0.0)', 'power-is-the-transform'],
      ['let s = x + c * s1 - s2;', 'let s = x + c * s1 + s2;', 'steps-are-the-recursion'],
      ['let c = 2.0 * sin_cos', 'let c = 1.0 * sin_cos', 'coefficient-is-twice-the-cosine'],
      ['amplitude: 2.0 * power', 'amplitude: 1.0 * power', 'readings-follow-from-power'],
      ['share: if energy > 0.0 { 2.0', 'share: if energy > 0.0 { 1.0', 'readings-follow-from-power'],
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
    expect(oracle.caseError({ ...c, input: { ...c.input, samples: [1] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: { coefficient: 0.5, power: 16 } })).toMatch(/whole/);
    expect(oracle.caseError({ ...c, expect: { coefficient: 1, power: 16 } })).toMatch(/coefficient/);
    expect(oracle.caseError({ ...c, expect: { coefficient: 0, power: 17 } })).toMatch(/power/);
    expect(oracle.matchesCase(c, { power: 16, coefficient: 1 })).toMatch(/coefficient/);
    const judge = (steps: unknown) => oracle.judge(c.input, { coefficient: 0, power: 16, amplitude: 1, share: 1, steps }, ['steps-are-the-recursion']).violations;
    expect(judge([])[0].message).toMatch(/0 steps for 8/);
    expect(judge(c.input.samples.map((x, n) => ({ n, x, s: 'x' })))[0].message).toMatch(/step 0/);
  });
});

describe('goertzel-algorithm: the trace', () => {
  const adapter = ADAPTERS['recursion-samples'];
  it('is one frame a sample, and anything else is refused', () => {
    expect(adapter.frames([{ n: 0, x: 1, s: 1, more: 2 }])).toEqual([{ n: 0, x: 1, s: 1 }]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ n: 0.5, x: 1, s: 1 }])).toThrow(/trace step 0/);
  });

  it('draws the samples shown, and says each in words', () => {
    const frames = [{ n: 0, x: 1, s: 1 }, { n: 1, x: -2, s: -1.5 }, { n: 2, x: 0, s: 0 }];
    expect(view.svg({}, frames, 2).match(/data-sample/g)).toHaveLength(2);
    expect(view.svg({}, frames, 99).match(/data-sample/g)).toHaveLength(3);
    expect(view.svg({}, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.svg({}, [{ n: 0, x: 0, s: 0 }], 1)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Sample 2 of 3: x = -2.000, s = -1.50000.');
    expect(view.caption([], 0, 'step')).toBe('No sample read yet.');
    expect(view.caption(frames, 0, 'run')).toBe('3 samples in the trace the script emitted.');
  });
});

describe('goertzel-algorithm: the plate', () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, data?: Parameters<typeof kernel.run>[3]) => recordAll(kernel.run({ ...base, ...over }, 9, new Meter(), data)).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => v.stats.find((s) => s.label === label)?.value ?? '';

  it('the recursion is the definition at any frequency, on a part of the block too', () => {
    const rnd = mulberry32(2);
    const x = Float64Array.from({ length: 97 }, () => rnd() - 0.5);
    for (const w of [0.01, 0.5, 1.234, 3.1]) {
      expect(goertzel(x, w)).toBeCloseTo(direct(x, w), 9);
      expect(goertzel(x.subarray(0, 40), w)).toBeCloseTo(direct(x, w, 40), 9);
    }
  });

  it('the law it draws is 1 on the tone, 2/π half a bin off a long block, nothing a bin away', () => {
    expect(dirichlet(0, 64)).toBe(1);
    expect(dirichlet(0.5, 1e6)).toBeCloseTo(2 / Math.PI, 6);
    expect(dirichlet(1, 64)).toBeLessThan(1e-12);
  });

  it('keeps the asked frequency inside the band at every end of its controls', () => {
    for (const off of [-4, 4]) for (const n of ['64', '512']) {
      const hz = parseFloat(read(last({ off, n }), 'Asked frequency'));
      expect(hz).toBeGreaterThan(0);
    }
  });

  it('asks a reader’s samples about their strongest bin, and names no truth for them', () => {
    const decl = ENTRIES.find((e) => e.id === ID)!.data[0];
    const rows = Array.from({ length: 64 }, (_, n) => 5 + 2 * Math.sin((2 * Math.PI * 9 * n) / 64));
    const parsed = parseData(decl, ['x', ...rows].join('\n'));
    if (!parsed.ok) throw new Error(JSON.stringify(parsed.errors));
    const v = last({ signal: optionValue('samples'), n: '64' }, () => parsed.table);
    expect(read(v, 'Asked frequency')).toBe('9.00 Hz, bin 9.00');
    expect(parseFloat(read(v, 'Amplitude at the asked frequency'))).toBeCloseTo(2, 3);
    expect(read(v, 'Amplitude a tone alone would give')).toBe('no reference on your data');
    expect(read(v, 'Input')).toMatch(/^your data, 64 samples/);
    const silent = parseData(decl, ['x', ...Array(16).fill(0)].join('\n'));
    if (!silent.ok) throw new Error('a silent series is a series');
    expect(read(last({ signal: optionValue('samples'), n: '64' }, () => silent.table), 'Share of the block’s energy')).toBe('0.0000');
  });

  it('asks the lab’s shared signal one frequency, for one multiplication a sample and four', () => {
    const m = new Meter();
    const x = Float64Array.from({ length: 256 }, (_, n) => Math.sin((Math.PI / 4) * n));
    expect(kernel.lab!(x, 8000, m).title).toBe('fs/8 holds 100.00 % of the energy');
    expect(m.get(MUL)).toBe(260);
    expect(kernel.lab!(new Float64Array(8), 8000, new Meter()).title).toBe('fs/8 holds 0.00 % of the energy');
  });
});
