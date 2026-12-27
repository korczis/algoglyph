// The tpdf-dither entries of the contract registries (ADR 0032): the independent judge of
// algorithms/tpdf-dither/algorithm.rhai. Nothing is rounded here: a level is right when no neighbour of it lies
// nearer to the sample with its noise, and the two means come from sums of their own.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const KINDS = ['none', 'even', 'triangle'];

/** The noise of sample n in steps: how many numbers are added up, and each less its own mean of a half. */
export const noiseOf = ({ kind, uniforms }, n) => uniforms.slice(2 * n, 2 * n + KINDS.indexOf(kind)).reduce((s, u) => s + (u - 0.5), 0);

/** The mean of the errors and of their squares, in steps, for levels already chosen. */
export function means({ samples, step }, levels) {
  const miss = levels.map((l, n) => l - samples[n] / step), of = (f) => miss.reduce((s, e) => s + f(e) / miss.length, 0);
  return { mean: of((e) => e), power: of((e) => e * e) };
}

/** What every value of one place between two levels gives for certain: the mean error and its power, in steps. */
export function expected(kind, place) {
  const f = place - Math.floor(place);
  if (kind === 'triangle') return { mean: 0, power: 0.25 };
  if (kind === 'even') return { mean: 0, power: f * (1 - f) };
  const e = f < 0.5 ? -f : 1 - f;
  return { mean: e, power: e * e };
}

/**
 * How far a sample with its noise may lie outside its level: not at all where the sum of the three numbers is exact,
 * and otherwise the rounding of that sum.
 */
const slack = (parts, place) => (parts.every((v) => Number.isInteger(v * 2 ** 20)) ? 0 : 1e-15 * (Math.abs(place) + 2));

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', dither: 'number', level: 'integer', value: 'number', error: 'number' } };

const list = (v, least, most, ok) => Array.isArray(v) && v.length >= least && v.length <= most && v.every((x) => Number.isFinite(x) && ok(x));

export const VALIDATORS = {
  'steps-to-round-to': {
    title: 'step is a number from 1e-9 to 1e6, and kind is none, even or triangle',
    check: (input) => (Number.isFinite(input?.step) && input.step >= 1e-9 && input.step <= 1e6 && KINDS.includes(input.kind) ? null : 'step must be a number from 1e-9 to 1e6, and kind none, even or triangle'),
  },
  'samples-within-a-million-steps': {
    title: 'samples holds 1 to 4096 numbers, none beyond a million steps',
    check: (input) => (list(input?.samples, 1, 4096, (v) => !(Math.abs(v) > 1e6 * input.step)) ? null : 'samples must be 1 to 4096 numbers, none beyond a million steps'),
  },
  'two-numbers-a-sample': {
    title: 'uniforms holds two numbers from 0 to just under 1 for every sample',
    check: (input) => (list(input?.uniforms, 2, 8192, (u) => u >= 0 && u < 1) && input.uniforms.length === 2 * input.samples?.length ? null : 'uniforms must hold two numbers from 0 to just under 1 for every sample'),
  },
};

export const PROPERTIES = {
  'noise-from-its-numbers': {
    title: 'every sample has the noise its two numbers and the kind give',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n) return `step ${n} says it is sample ${S[n].n}`;
        if (!(Math.abs(S[n].dither - noiseOf(input, n)) <= 1e-9)) return `sample ${n} has a noise of ${S[n].dither}, its numbers give ${noiseOf(input, n)}`;
      }
      return null;
    },
  },
  'nearest-level': {
    title: 'no level lies nearer to the sample with its noise than the one taken, half-way it is the upper one, and value and error belong to it',
    check({ samples, step, ...rest }, out) {
      for (const [n, s] of (out.steps ?? []).entries()) {
        const place = samples[n] / step + noiseOf(rest, n), far = (l) => Math.abs(l - place), room = slack([samples[n] / step, ...rest.uniforms.slice(2 * n, 2 * n + KINDS.indexOf(rest.kind))], place);
        if (place - s.level === 0.5 && room === 0) return `sample ${n}: half-way between two levels the upper one is taken, not ${s.level}`;
        for (const other of [s.level - 1, s.level + 1]) if (far(other) < far(s.level) - 2 * room) return `sample ${n}: level ${other} is ${far(other)} from the sample with its noise, level ${s.level} is ${far(s.level)}`;
        if (!(Math.abs(s.value - s.level * step) <= 1e-9 * step)) return `sample ${n}: level ${s.level} is worth ${s.level * step}, not ${s.value}`;
        if (!(Math.abs(samples[n] + s.error - s.value) <= 1e-8 * step)) return `sample ${n}: ${samples[n]} and an error of ${s.error} do not make ${s.value}`;
      }
      return null;
    },
  },
  'errors-averaged': {
    title: 'mean is the mean of the errors and power that of their squares',
    check(input, out) {
      const want = means(input, (out.steps ?? []).map((s) => s.level)), { step } = input;
      if (!(Math.abs(out.mean / step - want.mean) <= 1e-8)) return `a mean of ${out.mean}, the errors have ${want.mean * step}`;
      return Math.abs(out.power / step / step - want.power) <= 1e-8 ? null : `a power of ${out.power}, the errors have ${want.power * step * step}`;
    },
  },
};

const agrees = (e, i, levels) => {
  const { mean, power } = means(i, levels), near = (v, [n, d] = []) => Math.abs(v - n / d) <= 1e-9;
  return `${levels}` === `${e.levels}` && near(mean * i.step, e.mean_of) && near(power * i.step * i.step, e.power_of);
};

export const ORACLES = {
  'no-level-is-nearer': {
    title: 'every level held against its neighbours, without rounding, and both means from sums of their own, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, same = (v, w) => w?.length === v.length && v.every((x, n) => Math.abs(x - w[n] / e.over) <= 1e-12);
      if (KINDS[e.kind_of] !== i.kind || !same(i.samples, e.samples_of) || !same(i.uniforms, e.uniforms_of) || !same([i.step], [e.step_of])) return 'expect states other samples, another step or another dither';
      // of all levels near a sample the nearest; of two as near the upper one
      const levels = i.samples.map((x, n) => { const place = x / i.step + noiseOf(i, n); let best = Math.trunc(place) - 2; for (let l = best; l <= Math.trunc(place) + 2; l++) if (Math.abs(l - place) <= Math.abs(best - place)) best = l; return best; });
      return agrees(e, i, levels) ? null : `expects the levels ${e.levels}, the nearest are ${levels}`;
    },
    matchesCase(c, out) {
      const levels = out.steps.map((s) => s.level), near = (v, [n, d]) => Math.abs(v - n / d) <= 1e-9;
      if (!near(out.mean, c.expect.mean_of) || !near(out.power, c.expect.power_of)) return `a mean of ${out.mean} and a power of ${out.power}, expected ${c.expect.mean_of} and ${c.expect.power_of}`;
      return agrees(c.expect, c.input, levels) ? null : `levels ${levels}, expected ${c.expect.levels} with a mean of ${c.expect.mean_of} and a power of ${c.expect.power_of}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, levels: c.expect.levels.map((l, n) => (n ? l : l + 1)) } }; },
  },
};

export const ADAPTERS = {
  'dithered-samples': {
    title: 'one sample per frame: its noise, the level taken and the error left',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, dither: s.dither, level: s.level, value: s.value, error: s.error };
      });
    },
  },
};
