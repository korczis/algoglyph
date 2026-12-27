// The nlms-adaptive-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/nlms-adaptive-filter/algorithm.rhai. It runs no filter and keeps no weights. Every sample is one
// equation: its own error and the moves of the samples before it, each times how alike the two sets of samples
// held are, must add up to the wanted value.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const alike = (x, a, b, taps) => { let s = 0; for (let i = 0; i < taps && i <= a && i <= b; i++) s += x[a - i] * x[b - i]; return s; };

/** What each error moved the weights by, as a multiple of the samples held, and the part of it taken away. */
export function moves({ samples, taps, rate, small }, errors) {
  return errors.map((error, n) => {
    const power = alike(samples, n, n, taps), step = power > 1e-12 ? rate / (small + power) : 0;
    return { power, by: step * error, share: step * power };
  });
}

/** The first error that breaks its equation, with what the equation asks for; null when every one holds. */
export function unexplained(input, errors) {
  const { samples, wanted, taps } = input, M = moves(input, errors), size = [];
  for (let n = 0; n < M.length; n++) {
    let told = 0, scale = Math.abs(wanted[n]);
    for (let k = 0; k < n; k++) {
      if (M[k].by === 0) continue;
      told += M[k].by * alike(samples, k, n, taps);
      scale += Math.abs(M[k].by) * Math.sqrt(M[k].power * M[n].power);
    }
    size.push(scale);
    if (!(Math.abs(told + errors[n] - wanted[n]) <= 1e-9 * scale)) return { n, told, error: wanted[n] - told, size };
  }
  return null;
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { move: { n: 'integer', guess: 'number', error: 'number', after: 'number', power: 'number' } };

const signal = (v) => Array.isArray(v) && v.length >= 1 && v.length <= 2048 && v.every((x) => within(x, -1000, 1000));

export const VALIDATORS = {
  'as-many-wanted': {
    title: 'samples and wanted hold equally many numbers within ±1000, 1 to 2048',
    check: (input) => (signal(input?.samples) && signal(input.wanted) && input.samples.length === input.wanted.length ? null : 'samples and wanted must be equally long, 1 to 2048 numbers within ±1000'),
  },
  'taps-rate-and-small': {
    title: 'taps is a whole number from 1 to 32, rate from 0 to 2, small from 0 to 1000',
    check: (input) => (Number.isInteger(input?.taps) && within(input.taps, 1, 32) && within(input.rate, 0, 2) && within(input.small, 0, 1000) ? null : 'taps must be a whole number from 1 to 32, rate from 0 to 2 and small from 0 to 1000'),
  },
};

const listed = (input, S) => {
  if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
  for (let n = 0; n < S.length; n++) {
    const bad = eventError(EVENTS, 'move', S[n], `step ${n}`);
    if (bad) return bad;
    if (S[n].n !== n) return `step ${n} says it is sample ${S[n].n}`;
  }
  return null;
};
const largest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

export const PROPERTIES = {
  'one-equation-a-sample': {
    title: 'every error, with the moves of the samples before it, adds up to the wanted value',
    check(input, out) {
      const S = out.steps, bad = listed(input, S);
      if (bad) return bad;
      const first = unexplained(input, S.map((s) => s.error));
      if (first) return `sample ${first.n}: an error of ${S[first.n].error}, the moves before it leave ${first.error}`;
      const size = largest(input.wanted) + largest(S.map((s) => s.guess));
      const n = S.findIndex((s, k) => !(Math.abs(s.guess + s.error - input.wanted[k]) <= 1e-9 * size));
      return n < 0 ? null : `sample ${n}: a guess of ${S[n].guess} and an error of ${S[n].error} do not make ${input.wanted[n]}`;
    },
  },
  'a-share-of-the-error-gone': {
    title: 'asked again after its move, each sample keeps one less the share of its error',
    check(input, out) {
      const S = out.steps, bad = listed(input, S);
      if (bad) return bad;
      const M = moves(input, S.map((s) => s.error)), size = largest(S.flatMap((s) => [s.guess, s.error])) + largest(input.wanted);
      const n = S.findIndex((s, k) => !(Math.abs(s.after - (1 - M[k].share) * s.error) <= 1e-9 * size && Math.abs(s.power - M[k].power) <= 1e-9 * M[k].power));
      return n < 0 ? null : `sample ${n}: ${S[n].after} asked again at a power of ${S[n].power}, a share of ${M[n].share} leaves ${(1 - M[n].share) * S[n].error} at ${M[n].power}`;
    },
  },
  'weights-of-all-moves': {
    title: 'the last weights are all the moves added up',
    check(input, out) {
      const bad = listed(input, out.steps);
      if (bad) return bad;
      const M = moves(input, out.steps.map((s) => s.error)), W = out.weights;
      if (W?.length !== input.taps) return `${W?.length} weights for ${input.taps} taps`;
      for (let i = 0; i < W.length; i++) {
        let sum = 0, size = 0;
        for (let k = i; k < M.length; k++) { const part = M[k].by * input.samples[k - i]; sum += part; size += Math.abs(part); }
        if (!(Math.abs(W[i] - sum) <= 1e-12 * size)) return `weight ${i}: ${W[i]}, the moves add up to ${sum}`;
      }
      return null;
    },
  },
};

const near = (nums, dens, v) => nums?.length === v?.length && v.every((x, k) => Math.abs(nums[k] / dens[k] - x) <= 1e-9 * (1 + Math.abs(x)));

export const ORACLES = {
  'moves-explain-every-error': {
    title: 'one equation a sample, solved by no filter, and the share of the error every move takes away',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (e.taps !== i.taps || `${e.samples}` !== `${i.samples}` || `${e.wanted}` !== `${i.wanted}` || !near(e.rate_of?.slice(0, 1), e.rate_of?.slice(1), [i.rate]) || !near(e.small_of?.slice(0, 1), e.small_of?.slice(1), [i.small])) return 'expect states another filter or other signals';
      const errors = (e.errNums ?? []).map((v, k) => v / e.errDens?.[k]);
      if (errors.length !== i.samples.length) return `expects ${errors.length} errors for ${i.samples.length} samples`;
      const first = unexplained(i, errors);
      if (first) return `expects an error of ${errors[first.n]} at sample ${first.n}, the moves before it leave ${first.error}`;
      const M = moves(i, errors);
      return near(e.wNums, e.wDens, Array.from({ length: i.taps }, (_, k) => M.reduce((s, m, n) => s + m.by * (i.samples[n - k] ?? 0), 0))) ? null : 'the weights it expects are not its moves added up';
    },
    matchesCase(c, out) {
      const e = c.expect, errors = out.steps.map((s) => s.error);
      return near(e.errNums, e.errDens, errors) && near(e.wNums, e.wDens, out.weights) ? null : `errors ${errors} and weights ${out.weights}, expected ${e.errNums} over ${e.errDens} and ${e.wNums} over ${e.wDens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, errNums: c.expect.errNums.map((v, i) => (i ? v : v + c.expect.errDens[0])) } }; },
  },
};

export const ADAPTERS = {
  'moved-samples': {
    title: 'one sample per frame: the guess, the error before and after the move, and the power it was divided by',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'move', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, guess: s.guess, error: s.error, after: s.after, power: s.power };
      });
    },
  },
};
