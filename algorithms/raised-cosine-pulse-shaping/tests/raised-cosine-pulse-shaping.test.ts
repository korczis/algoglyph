// Raised-cosine pulse shaping against references of its own: the reference cases proved in Lean, pulses held against
// their spectrum, symbols read back whatever the slope, planted mutations the independent oracle must name, the
// trace's view, and the plate's eye.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { ADAPTERS, ORACLES, preconditionFailures } from '../../../src/contract/registry.mjs';
import { fromSpectrum, pulseTaps, type ShapingInput, type ShapingStep } from '../../../src/contract/raised-cosine-pulse-shaping.mjs';
import { view } from '../../../src/contract/views/symbols-at-their-instants';
import { mulberry32 } from '../../../src/engines/signal/input';
import { Meter, MUL, recordAll } from '../../../src/engines/signal/trace';
import type { Params } from '../../../src/core/plate';
import { beyond, kernel, raisedCosine, send } from '../plate/signal';
import { testClient } from '../../../test/support/lab';

const ID = 'raised-cosine-pulse-shaping';
const text = (p: string) => readFileSync(resolve(__dirname, '..', p), 'utf8');
const contract = JSON.parse(text('contract.json')) as Contract;
type Case = { id: string; input: ShapingInput; expect: { rolloff_of: number[]; taps: number[]; tap_dens: number[]; values: number[]; value_dens: number[] } };
type Out = { taps: number[]; values: number[]; steps: ShapingStep[] };
const cases = JSON.parse(text('cases.json')).cases as Case[];
const oracle = ORACLES['line-taken-apart'];
const PROPS = ['pulse-has-its-spectrum', 'nothing-left-of-line', 'symbols-read-back'];
const lab = testClient();
const judged = (source: string, input: unknown) => evaluate(lab, contract, source, input);
const onDisk = async (input: ShapingInput) => {
  const e = await judged(text('algorithm.rhai'), input);
  expect(e.status, e.message ?? '').toBe('ok');
  expect(e.verdict).toEqual({ ok: true, violations: [] });
  expect(e.ownCheck).toBe(true);
  return e;
};
const EX: ShapingInput = { symbols: [1, -1, -1, 1], per_symbol: 4, reach: 3, rolloff: 0.35 };

describe(`${ID} (algorithm.rhai)`, () => {
  for (const c of cases) {
    it(`case ${c.id}: the script on disk gives the proved line and the oracle holds`, async () => {
      const e = await onDisk(c.input);
      expect(oracle.caseError(c)).toBeNull();
      expect(oracle.matchesCase(c, e.output)).toBeNull();
      expect(oracle.matchesCase(oracle.contradict(c), e.output)).toMatch(/values/);
      expect(e.frameError).toBeNull();
      expect(e.frames).toHaveLength(c.input.symbols.length);
    });
  }

  it('gives every symbol back at its instant, whatever the slope and the neighbours', async () => {
    const rnd = mulberry32(8);
    // the roll-offs at which the formula of the pulse has nought over nought at a sample are among them
    for (const rolloff of [0, 0.125, 0.25, 0.5, 1, rnd(), rnd(), rnd()]) {
      const input = { symbols: Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => Math.round(200 * rnd() - 100) / 10), per_symbol: 1 + Math.floor(rnd() * 8), reach: 1 + Math.floor(rnd() * 8), rolloff };
      const { taps, values } = (await onDisk(input)).output as Out;
      input.symbols.forEach((s, k) => expect(values[(input.reach + k) * input.per_symbol]).toBeCloseTo(s, 10));
      expect(taps).toEqual([...taps].reverse());
    }
  });

  it('refuses what its preconditions exclude', () => {
    const ids = contract.declarations.contract.preconditions.map((p) => p.id);
    const failing = (over: Partial<Record<keyof ShapingInput, unknown>>) => preconditionFailures(ids, { ...EX, ...over }).map((f) => f.validator);
    expect(failing({})).toEqual([]);
    for (const symbols of [[], 'x', ['a'], [2e6], Array(65).fill(1)]) expect(failing({ symbols })).toEqual(['symbols-to-send']);
    for (const over of [{ per_symbol: 0 }, { per_symbol: 2.5 }, { reach: 9 }, { rolloff: -0.1 }, { rolloff: 1.1 }, { rolloff: '1' }]) expect(failing(over)).toEqual(['pulse-to-send-with']);
  });

  it('the independent oracle names each planted defect, with the package’s own check silenced', async () => {
    const mute = { find: 'fn check(input, output) {', replace: 'fn check(input, output) {\n    return true;' };
    const planted: [string, string, string][] = [
      ['let u = 2.0 * input.rolloff * t;', 'let u = 2.0 * t;', 'pulse-has-its-spectrum'],
      [' / (1.0 + u));', ');', 'pulse-has-its-spectrum'],
      ['values[k * per + i] += s * h;', 'values[k * per + i] = s * h;', 'nothing-left-of-line'],
      ['let before = values[at];', 'let before = s;', 'symbols-read-back'],
      ['steps: steps }', 'steps: [] }', 'symbols-read-back'],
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
    // no slope is the plain sine over its angle, and the widest one is a half halfway to the next symbol
    expect(fromSpectrum(0.5, 0)).toBeCloseTo(2 / Math.PI, 12);
    expect(fromSpectrum(0.5, 1)).toBeCloseTo(0.5, 12);
    expect(fromSpectrum(0, 0.4)).toBeCloseTo(1, 12);
    // the pulses are kept for a while, and asking for many does not change them
    for (let i = 0; i < 60; i++) expect(pulseTaps({ per_symbol: 1, reach: 1, rolloff: i / 100 })[1]).toBeCloseTo(1, 12);
    const c = cases[0];
    expect(oracle.caseError({ ...c, input: { ...c.input, symbols: [] } })).toMatch(/precondition/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/0 taps/);
    expect(oracle.caseError({ ...c, expect: { ...c.expect, values: c.expect.values.map((v) => v + 1) } })).toMatch(/left of the line/);
    const input = { symbols: [2], per_symbol: 1, reach: 1, rolloff: 0.5 };
    const right = { taps: [0, 1, 0], values: [0, 2, 0], steps: [{ symbol: 0, at: 1, before: 0, value: 2 }] };
    expect(oracle.matchesCase({ input, expect: { taps: [1, 1, 0], tap_dens: [1, 1, 1], values: [], value_dens: [] } }, right)).toMatch(/taps 0,1,0/);
    const judge = (over: object) => oracle.judge(input, { ...right, ...over }, PROPS).violations.map((v) => v.message).join('; ');
    const step = (over: object) => judge({ steps: [{ ...right.steps[0], ...over }] });
    expect(judge({})).toBe('');
    expect(judge({ taps: [1] })).toMatch(/1 taps for a pulse of 3/);
    expect(judge({ taps: [0.1, 1, 0] })).toMatch(/tap 0 is 0.1/);
    expect(judge({ values: [2] })).toMatch(/1 values for a line of 3/);
    expect(judge({ values: [0, 2, 1] })).toMatch(/is left of the line at sample 2/);
    expect(judge({ values: [0, 1, 0] })).toMatch(/symbol 0 is 2, but 2 and 1 are read/);
    expect(judge({ steps: [] })).toMatch(/0 steps for 1/);
    expect(step({ before: 'x' })).toMatch(/step 0/);
    expect(step({ at: 0 })).toMatch(/symbol 0 at sample 0, not 0 at 1/);
    expect(step({ before: 1 })).toMatch(/1 stood at the instant/);
    expect(step({ value: 1 })).toMatch(/but 1 and 2 are read/);
  });
});

describe(`${ID}: the trace`, () => {
  const adapter = ADAPTERS['symbols-at-their-instants'];
  const frames = [{ symbol: 0, at: 4, before: 0, value: 1 }, { symbol: 1, at: 6, before: -1e-17, value: -3 }];
  it('is one frame a symbol, and anything else is refused', () => {
    expect(adapter.frames([{ ...frames[0], more: 4 }])).toEqual([frames[0]]);
    expect(() => adapter.frames('x')).toThrow(/not a list/);
    expect(() => adapter.frames([{ ...frames[0], at: 'a' }])).toThrow(/trace step 0/);
  });

  it('draws the line of the symbols so far, and says each one in words', () => {
    const input = { symbols: [1, -3], per_symbol: 2, reach: 2, rolloff: 0.5 };
    const marks = (upto: number) => { const s = view.svg(input, frames, upto); return [s.match(/<polyline/g)?.length ?? 0, s.match(/<circle/g)?.length ?? 0]; };
    expect(marks(0)).toEqual([0, 0]);
    expect(marks(1)).toEqual([2, 1]);
    expect(marks(9)).toEqual([2, 2]);
    // the line goes through the dot of the last symbol
    const s = view.svg(input, frames, 2);
    const [, cx, cy] = [...s.matchAll(/cx="([\d.]+)" cy="([\d.]+)"/g)].at(-1)!;
    expect(s.slice(s.indexOf('data-curve="line"'))).toContain(`${cx},${cy}`);
    for (const nothing of [null, { reach: 'x', rolloff: 7 }]) expect(view.svg(nothing, frames, 2) + view.svg(nothing, [], 0)).not.toMatch(/NaN|Infinity/);
    expect(view.caption(frames, 2, 'step')).toBe('Symbol 2 of 2 at sample 6: 0.0000 stood there before, -3.0000 now.');
    expect(view.caption([], 0, 'step')).toBe('No symbol yet.');
    expect(view.caption(frames, 0, 'run')).toBe('2 symbols in the trace the script emitted.');
  });
});

describe(`${ID}: the plate`, () => {
  const base: Params = Object.fromEntries((kernel.params ?? []).map((d) => [d.key, d.value]));
  const last = (over: Params, seed = 1) => recordAll(kernel.run({ ...base, ...over }, seed, new Meter())).at(-1)!;
  const read = (v: ReturnType<typeof last>, label: string) => parseFloat(v.stats.find((s) => s.label === label)?.value ?? '');

  it('makes the pulse that the spectrum gives, and sends it once a symbol', () => {
    for (const rolloff of [0, 0.25, 0.35, 0.5, 1]) {
      const want = pulseTaps({ per_symbol: 6, reach: 4, rolloff });
      raisedCosine(6, 4, rolloff).forEach((v, i) => expect(v).toBeCloseTo(want[i], 9));
    }
    const m = new Meter();
    expect(Array.from(send([1, -2], [1, 2, 1], 2, m))).toEqual([1, 2, -1, -4, -2]);
    expect(m.get(MUL)).toBe(6);
    // a single one has the same energy at all frequencies
    expect(beyond([0, 1, 0], 2, 0.5)).toBeCloseTo(0.5, 12);
  });

  it('reads every symbol right at its instant, however short the pulse is cut', () => {
    for (const over of [{}, { rolloff: 0, reach: 1 }, { rolloff: 1 }, { levels: '4' }] as Params[]) {
      const v = last(over);
      expect(read(v, 'Furthest a reading is off')).toBeLessThan(1e-4);
      expect(read(v, 'The eye is open')).toBe(100);
    }
    expect(read(last({ rolloff: 0, reach: 1 }), 'Energy beyond the band')).toBeGreaterThan(1);
    expect(read(last({}), 'Energy beyond the band')).toBeLessThan(0.001);
  });

  it('closes the eye when read late, and least with the widest slope', () => {
    const open = (rolloff: number, seed: number) => read(last({ rolloff, late: 0.1 }, seed), 'The eye is open');
    for (let seed = 1; seed <= 5; seed++) {
      expect(open(1, seed)).toBeGreaterThan(open(0.35, seed) + 5);
      expect(open(0.35, seed)).toBeGreaterThan(open(0, seed) + 2);
    }
    expect(read(last({ levels: '4', late: 0.4 }), 'The eye is open')).toBe(0);
  });
});
