// The state-variable-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/state-variable-filter/algorithm.rhai. It keeps no integrator: band and low are two equations in two
// unknowns, built from the outputs before by the rule of the trapezium and solved by Cramer's rule.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const pullAt = (input, n) => input.pulls[input.pulls.length === 1 ? 0 : n];

/** Low, band, high and the energy held after every sample, and the largest size met so far. */
export function loop(input) {
  let low = 0, band = 0, high = 0, pull = 0, size = 0;
  return input.samples.map((x, n) => {
    // what each integrator brings from the sample before: its output and half a step more
    const a = band + pull * high, b = low + pull * band;
    pull = pullAt(input, n);
    const c = 1 + pull * input.damping, right = a + pull * x, det = c + pull * pull;
    band = (right - pull * b) / det;
    low = (c * b + pull * right) / det;
    high = pull > 1 ? (band - a) / pull : x - input.damping * band - low;
    const energy = (band + pull * high) ** 2 + (low + pull * band) ** 2;
    size = Math.max(size, Math.abs(x), Math.sqrt(energy), Math.abs(high));
    return { low, band, high, energy, size };
  });
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', share: 'number', low: 'number', band: 'number', high: 'number', energy: 'number' } };

export const VALIDATORS = {
  'sound-to-split': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'pulls-and-damping': {
    title: 'pulls holds one number from 0 to 1000 or one for each sample, and damping is from 0 to 10',
    check: (input) => (Array.isArray(input?.pulls) && (input.pulls.length === 1 || input.pulls.length === input.samples?.length) && input.pulls.every((v) => within(v, 0, 1000)) && within(input.damping, 0, 10) ? null : 'pulls must be one number from 0 to 1000 or one for each sample, and damping from 0 to 10'),
  },
};

export const PROPERTIES = {
  'three-parts-of-the-loop': {
    title: 'low, band and high are what two trapezium sums in a loop give, and the share is the angle of the pull',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = loop(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n) return `step ${n} says it is sample ${S[n].n}`;
        for (const k of ['low', 'band', 'high']) if (!(Math.abs(S[n][k] - want[n][k]) <= 1e-8 * want[n].size)) return `sample ${n}: ${k} is ${S[n][k]}, the loop gives ${want[n][k]}`;
        if (!(Math.abs(Math.PI * S[n].share - Math.atan(pullAt(input, n))) <= 1e-9)) return `sample ${n}: a pull of ${pullAt(input, n)} is not at ${S[n].share} of the rate`;
      }
      return null;
    },
  },
  'integrator-energy-accounted': {
    title: 'the energy held is that of the two integrators, and it does not grow while the input is silent',
    check(input, out) {
      const S = out.steps ?? [], want = loop(input);
      for (let n = 0; n < S.length; n++) {
        const tol = 1e-8 * want[n].size ** 2;
        if (!(Math.abs(S[n].energy - want[n].energy) <= tol)) return `sample ${n}: an energy of ${S[n].energy}, the integrators hold ${want[n].energy}`;
        if (input.samples[n] === 0 && !(S[n].energy <= (n ? S[n - 1].energy : 0) + tol)) return `sample ${n}: the energy grew in silence`;
      }
      return null;
    },
  },
};

const NAMES = ['low', 'band', 'high'];
const flat = (steps) => steps.flatMap((s) => NAMES.map((k) => s[k]));

export const ORACLES = {
  'trapezium-pair': {
    title: 'two trapezium sums in a loop, solved by Cramer’s rule from the outputs alone, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (a, b, v) => Math.abs(a / b - v) <= 1e-12;
      if (`${e.samples}` !== `${i.samples}` || !is(e.damping_of?.[0], e.damping_of?.[1], i.damping) || !i.samples.every((_, n) => is(e.pull_nums?.[n], e.pull_dens?.[n], pullAt(i, n)))) return 'expect states another filter or other samples';
      const want = flat(loop(i));
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the loop gives ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect, got = flat(out.steps);
      return got.length === e.nums.length && got.every((v, n) => Math.abs(v - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(v))) ? null : `outputs ${got}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'three-way-samples': {
    title: 'one sample per frame: low, band and high, the share of the rate and the energy held',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, share: s.share, low: s.low, band: s.band, high: s.high, energy: s.energy };
      });
    },
  },
};
