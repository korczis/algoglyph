// The package algoglyph.one-euro-filter and the compiled kernel behind algoglyph.filter.one-euro,
// held to the paper's formulas. The script is read from disk and run in the lab module, so a fault
// planted in algorithm.rhai fails here; the expectations are cases.json (60-digit decimals), closed
// forms computed in this file, and the weighted sum of src/contract/one-euro-filter.mjs.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BOUNDS, PROPERTIES, reference, VALIDATORS, type Recording } from '../../../src/contract/one-euro-filter.mjs';
import { ADAPTERS, ORACLES } from '../../../src/contract/registry.mjs';
import { evaluate, mutate, type Contract } from '../../../src/contract/run';
import { viewFor } from '../../../src/contract/views';
import { testClient } from '../../../test/support/lab';
import { filter } from '../plate/engine';

const here = 'algorithms/one-euro-filter';
const source = readFileSync(`${here}/algorithm.rhai`, 'utf8');
const contract = JSON.parse(readFileSync(`${here}/contract.json`, 'utf8')) as Contract;
const cases = JSON.parse(readFileSync(`${here}/cases.json`, 'utf8')).cases as { id: string; input: Recording; expect: { filtered: number[][]; tolerance: number } }[];
const byId = (id: string) => cases.find((c) => c.id === id)!;
const lab = testClient();
const ALL = Object.keys(PROPERTIES);
const oracle = ORACLES['one-euro-weighted-sum'];

interface Out { filtered: number[][]; samples: number; steps: { action: string; dt: number; cutoff: number; alpha: number; speed: number; y: number }[] }
const run = async (input: Recording, text = source) => {
  const e = await evaluate(lab, contract, text, input);
  if (e.status !== 'ok') throw new Error(e.message ?? e.status);
  return { ...e, output: e.output as unknown as Out };
};
/** The same recording through the Rust kernel, which takes a missing value as null. */
const kernel = ({ missing, ...rest }: Recording): number[][] => {
  const gone = new Set(missing.map(String));
  const env = filter({ contract_version: 1, ...rest, channels: rest.channels.map((ch, c) => ch.map((v, k) => (gone.has(`${c},${k}`) ? null : v))) });
  if (!env.ok) throw new Error(`${env.error.reason}: ${env.error.message}`);
  return env.result.channels;
};
const as32 = (channels: number[][]) => channels.map((ch) => ch.map(Math.fround));
const plain = (over: Partial<Recording>): Recording => ({ min_cutoff: 1, beta: 0, d_cutoff: 1, t_ms: [0, 20, 40, 60], channels: [[0, 8, 8, 8]], missing: [], ...over });
/** The share of a step that one sample of a first-order low-pass leaves: 1 − α = 1/(1 + 2πf·dt). */
const keeps = (f: number, dt: number) => 1 / (1 + 2 * Math.PI * f * dt);

describe('one-euro-filter: the script and the kernel on every reference case', () => {
  for (const c of cases) {
    it(`${c.id}: both give the decimal reference, and the same 32-bit values`, async () => {
      const { output, verdict, ownCheck } = await run(c.input);
      expect(oracle.matchesCase(c, output)).toBeNull();
      expect(verdict).toEqual({ ok: true, violations: [] });
      expect(ownCheck).toBe(true);
      expect(kernel(c.input)).toEqual(as32(output.filtered));
    });
  }

  it('agree to the last 32-bit digit on seeded recordings over the whole range of the parameters', async () => {
    let x = 20121;
    const r = () => (x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 2 ** 32;
    for (let i = 0; i < 40; i++) {
      const hz = () => [1e-6, 1e6, 10 ** (12 * r() - 6)][Math.floor(3 * r())];
      const t_ms = [0];
      while (t_ms.length < 25) t_ms.push(t_ms.at(-1)! + (r() < 0.1 ? 0 : 20 * (1 + r())));
      const channels = [0, 1].map(() => t_ms.map(() => Math.fround(200 * r() - 100)));
      const input: Recording = { min_cutoff: hz(), beta: [0, 1e6, 10 ** (12 * r() - 6)][i % 3], d_cutoff: hz(), t_ms, channels, missing: [[0, 1 + (i % 24)], [1, i % 25]] };
      const { output, verdict, ownCheck } = await run(input);
      expect(verdict, JSON.stringify(input)).toEqual({ ok: true, violations: [] });
      expect(ownCheck).toBe(true);
      expect(kernel(input)).toEqual(as32(output.filtered));
    }
  });
});

describe('one-euro-filter: each parameter at both of its limits, against closed forms', () => {
  it('min_cutoff: what is left of a step after n samples is the product of 1/(1 + 2πf·dt)', async () => {
    for (const f of [...BOUNDS.cutoff, 0.005, 1]) {
      const input = plain({ min_cutoff: f, t_ms: [0, 20, 45, 1045], channels: [[0, 8, 8, 8]] });
      const want = [0, 8 * (1 - keeps(f, 0.02)), 8 * (1 - keeps(f, 0.02) * keeps(f, 0.025)), 8 * (1 - keeps(f, 0.02) * keeps(f, 0.025) * keeps(f, 1))];
      (await run(input)).output.filtered[0].forEach((y, k) => expect(Math.abs(y - want[k])).toBeLessThan(1e-12));
      kernel(input)[0].forEach((y, k) => expect(Math.abs(y - want[k])).toBeLessThan(1e-6));
    }
  });

  it('beta: 0 ignores the speed, and 1e6 opens the cutoff until the output is the sample', async () => {
    const steps = async (beta: number) => (await run(plain({ beta }))).output;
    const none = await steps(0);
    expect(none.steps.map((s) => s.cutoff)).toEqual([1, 1, 1, 1]);
    expect(none.steps[1].speed).toBeGreaterThan(0);
    const most = await steps(BOUNDS.beta);
    // the first speed is 8/0.02 s through a 1 Hz low-pass: 400·(1 − 1/(1 + 2π·0.02)) units a second
    const speed = 400 * (1 - keeps(1, 0.02));
    expect(Math.abs(most.steps[1].speed - speed)).toBeLessThan(1e-9);
    expect(most.steps[1].cutoff / (1 + 1e6 * speed)).toBeCloseTo(1, 12);
    expect(Math.abs(most.filtered[0][1] - 8)).toBeLessThan(1e-5);
    expect(none.filtered[0][1]).toBeLessThan(1);
  });

  it('d_cutoff: 1e-6 Hz sees almost no speed, and 1e6 Hz sees the whole of it at once', async () => {
    for (const [g, share] of [[1e-6, 1 - keeps(1e-6, 0.02)], [1e6, 1 - keeps(1e6, 0.02)]]) {
      const { output } = await run(plain({ d_cutoff: g, beta: 0.01 }));
      expect(output.steps[1].speed / (400 * share)).toBeCloseTo(1, 9);
      expect(output.filtered[0][1]).toBeCloseTo(8 * (1 - keeps(1 + 0.01 * 400 * share, 0.02)), 9);
    }
  });

  it('a larger min_cutoff, a larger beta and a larger gap each follow a step more closely', async () => {
    const reached = async (over: Partial<Recording>) => (await run(plain(over))).output.filtered[0][1];
    for (const pair of [[{ min_cutoff: 1 }, { min_cutoff: 2 }], [{ beta: 0 }, { beta: 0.01 }], [{}, { t_ms: [0, 30, 50, 70] }]]) {
      expect(await reached(pair[0])).toBeLessThan(await reached(pair[1]));
    }
  });
});

describe('one-euro-filter: positions about every 15 seconds, the way Grand Finale calls it', () => {
  const { input } = byId('sparse-fixes');
  const out = kernel(input);

  it('is the case the test means: two channels at 0.005 Hz, beta 0.0001 and 0.05 Hz', () => {
    expect([input.min_cutoff, input.beta, input.d_cutoff, input.channels.length]).toEqual([0.005, 0.0001, 0.05, 2]);
    const gaps = input.t_ms.slice(1).map((t, k) => t - input.t_ms[k]).filter((g) => g > 0);
    expect(Math.min(...gaps)).toBeGreaterThan(14000);
    expect(Math.max(...gaps)).toBeLessThan(16000);
  });

  it('never leaves the box of the positions measured so far, and steadies them at rest', () => {
    const gone = new Set(input.missing.map(([, k]) => k));
    out.forEach((ch, c) => ch.forEach((y, k) => {
      const seen = input.channels[c].slice(0, k + 1).filter((_, j) => !gone.has(j) && input.t_ms[j] !== input.t_ms[j - 1]);
      expect(y).toBeGreaterThanOrEqual(Math.min(...seen));
      expect(y).toBeLessThanOrEqual(Math.max(...seen));
    }));
    // samples 1 to 7 rest at the start: the output moves less from fix to fix than the fixes do
    const travel = (ch: number[]) => ch.slice(1, 8).reduce((sum, v, k) => sum + Math.abs(v - ch[k]), 0);
    for (const c of [0, 1]) expect(travel(out[c])).toBeLessThan(travel(input.channels[c]) / 2);
  });

  it('repeats a lost fix and a repeated time, and measures the next gap from the lost fix', async () => {
    const { output } = await run(input);
    for (const ch of out) { expect(ch[12]).toBe(ch[11]); expect(ch[17]).toBe(ch[16]); }
    expect(output.steps[2 * 12].action).toBe('hold-clock');
    expect(output.steps[2 * 17].action).toBe('hold-missing');
    expect(output.steps[2 * 18].dt).toBe((input.t_ms[18] - input.t_ms[17]) / 1000);
  });
});

describe('one-euro-filter: what is refused', () => {
  const refuse = async (over: Partial<Recording>, why: RegExp) => {
    const input = plain(over);
    const env = await lab.ask({ op: 'eval', script: `${source}\nrun(input)`, scope: { input } });
    expect(env.ok, JSON.stringify(over).slice(0, 80)).toBe(false);
    if (!env.ok) expect(env.error.message).toMatch(why);
    expect((await evaluate(lab, contract, source, input)).status).toBe('precondition');
  };

  it('the script refuses a recording its validator refuses', async () => {
    await refuse({ t_ms: [0, 4e-4, 40, 60] }, /time advances by/);
    await refuse({ t_ms: [1.8e12, 1.8e12 + 2.5e-4, 1.8e12 + 40, 1.8e12 + 60] }, /time advances by/);
    await refuse({ t_ms: [0, 20, 40, 1.1e15] }, /beyond 1e15/);
    await refuse({ t_ms: [], channels: [[]] }, /at least one sample/);
    await refuse({ channels: [] }, /at least one sample/);
    await refuse({ channels: [[0, 8, 8]] }, /3 values for 4 times/);
    await refuse({ channels: [[0, 8, 8, 1e39]] }, /does not fit a 32-bit float/);
    await refuse({ missing: [[0, 4]] }, /not a \[channel, sample\]/);
    await refuse({ missing: [[1, 0]] }, /not a \[channel, sample\]/);
  });

  it('takes a step of exactly 0.0005 ms, as the kernel does, and neither takes a shorter one', async () => {
    const input = plain({ t_ms: [0, 5e-4, 1e-3, 1.5e-3] });
    expect(kernel(input)).toEqual(as32((await run(input)).output.filtered));
    expect(() => kernel(plain({ t_ms: [0, 4.9e-4, 1, 2] }))).toThrow(/step_too_small/);
  });

  it('a parameter one past either limit is refused by the package schema, the validator and the kernel', async () => {
    const described = await lab.ask({ op: 'install', name: 'one-euro-filter', source });
    expect(described.ok).toBe(true);
    for (const over of [{ min_cutoff: 0.9e-6 }, { min_cutoff: 1.1e6 }, { d_cutoff: 0.9e-6 }, { d_cutoff: 1.1e6 }, { beta: -0.1 }, { beta: 1.1e6 }]) {
      const env = await lab.ask({ op: 'invoke', id: 'user.one-euro-filter', input: plain(over) });
      expect(env.ok ? 'answered' : env.error.reason, JSON.stringify(over)).toBe('out_of_range');
      expect(VALIDATORS['one-euro-parameters'].check(plain(over))).not.toBeNull();
      expect(() => kernel(plain(over))).toThrow(/invalid_parameter/);
    }
    const wide = await lab.ask({ op: 'invoke', id: 'user.one-euro-filter', input: plain({ channels: Array(9).fill([0, 8, 8, 8]) }) });
    expect(wide.ok ? 'answered' : wide.error.reason).toBe('too_many_items');
  });

  it('runs the largest recording the package takes, 8 channels of 512 samples', async () => {
    const t_ms = Array.from({ length: BOUNDS.samples }, (_, k) => 20 * k);
    const input = plain({ beta: 0.01, t_ms, channels: Array.from({ length: BOUNDS.channels }, (_, c) => t_ms.map((_, k) => Math.abs((k % 64) - 32) * (c + 1))) });
    const { output, ownCheck } = await run(input);
    expect([output.steps.length, ownCheck]).toEqual([4096, true]);
    expect(kernel(input)).toEqual(as32(output.filtered));
  });
});

describe('one-euro-filter: the judge can refuse', () => {
  const { input } = byId('two-channels');
  const faults: [string, string, string, string[]][] = [
    ['the speed is ignored', 'min_cutoff + beta * speed.abs()', 'min_cutoff', ['matches-weighted-sum']],
    ['the speed comes from the last input', 'let d = (x - y[c]) / dt;', 'let d = (x - input.channels[c][k - 1].to_float()) / dt;', ['matches-weighted-sum', 'steps-show-the-run']],
    ['d_cutoff is ignored', 'weight(d_cutoff, dt)', 'weight(min_cutoff * 3.0, dt)', ['matches-weighted-sum']],
    ['a missing sample is filtered', '} else if gone[c][k] {\n                action = "hold-missing";', '} else if false {\n                action = "hold-missing";', ['holds-repeat-the-output']],
    ['a stopped clock is not recorded', 'action = "hold-clock";', 'action = "hold-missing";', ['steps-show-the-run']],
    ['a missing first sample passes', 'if gone[c][k] {\n                    action = "start-missing";', 'if false {\n                    action = "start-missing";', ['holds-repeat-the-output']],
    ['the output overshoots', 'y[c] += alpha * (x - y[c]);', 'y[c] += 2.0 * alpha * (x - y[c]);', ['stays-between']],
  ];
  for (const [name, find, replace, violates] of faults) {
    it(`a fault planted in the script is named: ${name}`, async () => {
      const at = name.includes('first') ? byId('first-missing').input : input;
      const { verdict } = await run(at, mutate(source, [{ find, replace }]));
      expect(verdict!.violations.map((v) => v.property)).toEqual(expect.arrayContaining(violates));
    });
  }

  it('every property refuses an answer doctored against it, and a malformed one', async () => {
    const good = (await run(input)).output;
    const doctor = (change: (o: Out) => void) => { const o = structuredClone(good); change(o); return oracle.judge(input, o, ALL).violations.map((v) => v.property); };
    expect(doctor(() => {})).toEqual([]);
    expect(doctor((o) => { o.filtered[0][4] += 1e-6; })).toContain('matches-weighted-sum');
    expect(doctor((o) => { o.filtered[1][3] += 1e-13; })).toContain('holds-repeat-the-output');
    expect(doctor((o) => { o.filtered[0][4] = 12.5; })).toContain('stays-between');
    expect(doctor((o) => { o.steps[8].speed *= 1.01; })).toEqual(['steps-show-the-run']);
    expect(doctor((o) => { o.steps[8].alpha *= 1.01; })).toEqual(['steps-show-the-run']);
    expect(doctor((o) => { o.steps.pop(); })).toEqual(['steps-show-the-run']);
    expect(doctor((o) => { o.steps[8].action = 'guess'; })).toEqual(['steps-show-the-run']);
    expect(doctor((o) => { o.filtered[0].pop(); })).toEqual(expect.arrayContaining(['matches-weighted-sum', 'holds-repeat-the-output', 'stays-between']));
  });

  it('a reference case that breaks a precondition or expects nothing is refused', () => {
    const c = byId('halving');
    expect(oracle.caseError(c)).toBeNull();
    expect(oracle.caseError({ ...c, input: { ...c.input, beta: -1 } })).toMatch(/beta/);
    expect(oracle.caseError({ ...c, expect: {} })).toMatch(/expects no filtered channels/);
    expect(oracle.caseError(oracle.contradict(c))).toMatch(/expected/);
  });

  it('with beta = 0 the oracle itself is the closed form of a first-order low-pass', () => {
    reference(plain({}), 0).forEach((r, k) => expect(Math.abs(r.y - 8 * (1 - keeps(1, 0.02) ** k))).toBeLessThan(1e-13));
  });
});

describe('one-euro-filter: the picture of the trace', () => {
  it('draws the updates shown, marks the held ones, and says what each did', async () => {
    const { input } = byId('two-channels');
    const { frames, output } = await run(input);
    const view = viewFor('one-euro-updates');
    expect(frames).toHaveLength(20);
    expect((view.svg(input, frames, 20).match(/<circle/g) ?? []).length).toBe(20);
    expect((view.svg(input, frames, 20).match(/fill-none stroke-body-subtle/g) ?? []).length).toBe(output.steps.filter((s) => s.action.startsWith('hold')).length);
    expect((view.svg(input, frames, 3).match(/<circle/g) ?? []).length).toBe(3);
    expect(view.caption(frames, 2, 'step')).toMatch(/^Update 2 of 20, channel 1, sample 0: first sample,/);
    expect(view.caption(frames, 8, 'step')).toMatch(/missing, output repeated/);
    expect(view.caption(frames, 1, 'run')).toBe('20 updates in the trace the script emitted.');
    expect(view.caption([], 1, 'step')).toBe('No update yet.');
    expect(() => ADAPTERS['one-euro-updates'].frames([{ sample: 0 }])).toThrow(/trace step 1/);
    expect(() => ADAPTERS['one-euro-updates'].frames(null)).toThrow(/not a list/);
  });
});
