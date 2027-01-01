// The lms-adaptive-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/lms-adaptive-filter/algorithm.rhai. It keeps no weights while it goes: a guess is the sum of all
// errors before it, each times how alike the samples held then and now are.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** Every power, guess and error, and the weights that the errors add up to; `said` are the errors to go by, or its own.
 *  `reach` is the size of what was added up: a sum can be no surer than that. */
export function learnt({ samples, wanted, taps, rate, normalised }, said) {
  const at = (n) => (n < 0 ? 0 : samples[n]), moves = [], steps = [];
  for (let n = 0; n < samples.length; n++) {
    let guess = 0, power = 0, reach = Math.abs(wanted[n]);
    for (let i = 0; i < taps; i++) power += at(n - i) ** 2;
    for (let k = 0; k < n; k++) {
      if (moves[k] === 0) continue;
      let alike = 0;
      for (let i = 0; i < taps; i++) alike += at(k - i) * at(n - i);
      guess += moves[k] * alike;
      for (let i = 0; i < taps; i++) reach += Math.abs(moves[k] * at(k - i) * at(n - i));
    }
    const error = wanted[n] - guess;
    const by = said ? said[n] : error;
    moves.push(!normalised ? rate * by : power > 1e-12 ? (rate * by) / power : 0);
    steps.push({ n, guess, error, power, reach });
  }
  const each = (f) => Array.from({ length: taps }, (_, i) => moves.reduce((s, m, k) => s + f(m * at(k - i)), 0));
  return { steps, weights: each((v) => v), reaches: each(Math.abs) };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', guess: 'number', error: 'number', power: 'number' } };

const signal = (v) => Array.isArray(v) && v.length >= 1 && v.length <= 2048 && v.every((x) => within(x, -1000, 1000));

export const VALIDATORS = {
  'samples-and-wanted': {
    title: 'samples and wanted hold equally many numbers within ±1000, 1 to 2048',
    check: (input) => (signal(input?.samples) && signal(input.wanted) && input.samples.length === input.wanted.length ? null : 'samples and wanted must be equally long, 1 to 2048 numbers within ±1000'),
  },
  'taps-and-rate': {
    title: 'taps is a whole number from 1 to 32, rate from 0 to 2, normalised true or false',
    check: (input) => (Number.isInteger(input?.taps) && within(input.taps, 1, 32) && within(input.rate, 0, 2) && typeof input.normalised === 'boolean' ? null : 'taps must be a whole number from 1 to 32, rate from 0 to 2 and normalised true or false'),
  },
};

export const PROPERTIES = {
  'errors-from-the-errors-before': {
    title: 'every guess is what the errors before it add up to, and the error what is missing to the wanted value',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = learnt(input, S.map((s) => s?.error)).steps;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const off = ['guess', 'error', 'power'].find((k) => !(Math.abs(S[n][k] - want[n][k]) <= 1e-11 * (k === 'power' ? want[n].power : want[n].reach)));
        if (S[n].n !== n || off) return `sample ${n}: ${JSON.stringify(S[n])}; the errors before add up to ${JSON.stringify(want[n])}`;
      }
      return null;
    },
  },
  'weights-from-the-errors': {
    title: 'the last weights are all the moves added up',
    check(input, out) {
      const { weights, reaches } = learnt(input, out.steps.map((s) => s.error));
      const i = weights.findIndex((w, k) => !(Math.abs(w - out.weights?.[k]) <= 1e-11 * reaches[k]));
      return i < 0 && out.weights.length === weights.length ? null : `weight ${i}: ${out.weights?.[i]}, the moves add up to ${weights[i]}`;
    },
  },
};

export const ORACLES = {
  'no-weights-kept': {
    title: 'every guess from the errors before it, with no weights kept, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (e.taps !== i.taps || `${e.samples}` !== `${i.samples}` || `${e.wanted}` !== `${i.wanted}` || i.normalised || Math.abs(e.rate_of?.[0] / e.rate_of?.[1] - i.rate) > 1e-12) return 'expect states another filter or other signals';
      const { steps, weights } = learnt(i), same = (nums, dens, v) => nums?.length === v.length && v.every((x, k) => Math.abs(nums[k] / dens[k] - x) <= 1e-9);
      return same(e.errNums, e.errDens, steps.map((s) => s.error)) && same(e.wNums, e.wDens, weights) ? null : `expects errors ${e.errNums} over ${e.errDens}, they are ${steps.map((s) => s.error)}`;
    },
    matchesCase(c, out) {
      const e = c.expect, near = (nums, dens, v) => v.length === nums.length && v.every((x, k) => Math.abs(nums[k] / dens[k] - x) <= 1e-9);
      return near(e.errNums, e.errDens, out.steps.map((s) => s.error)) && near(e.wNums, e.wDens, out.weights) ? null : `errors ${out.steps.map((s) => s.error)}, expected ${e.errNums} over ${e.errDens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, errNums: c.expect.errNums.map((v, i) => (i ? v : v + c.expect.errDens[0])) } }; },
  },
};

export const ADAPTERS = {
  'learning-samples': {
    title: 'one sample per frame: the guess, the error and the power of the samples held',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, guess: s.guess, error: s.error, power: s.power };
      });
    },
  },
};
