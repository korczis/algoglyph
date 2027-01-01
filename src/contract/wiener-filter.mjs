// The wiener-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/wiener-filter/algorithm.rhai. It solves nothing. It runs each step's weights over the samples,
// takes the answers from the wanted values and asks whether what is missing has anything in common with a sample
// the filter held. If it has not, no other weights are better (algorithm.lean, no_better).
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const squares = (v) => v.reduce((s, x) => s + x * x, 0);

/** What the weights leave of the wanted signal, up to the last sample they still hold. */
export function missing({ samples, wanted }, weights) {
  return Array.from({ length: samples.length + weights.length - 1 }, (_, n) => {
    let e = wanted[n] ?? 0;
    for (let i = Math.max(0, n - samples.length + 1); i < weights.length && i <= n; i++) e -= weights[i] * samples[n - i];
    return e;
  });
}

/** How much a signal has in common with the samples so many places earlier. */
export function inCommon(samples, signal, lag) {
  let s = 0;
  for (let n = 0; n < samples.length && n + lag < signal.length; n++) s += samples[n] * signal[n + lag];
  return s;
}

/** The most the errors have in common with samples at one place, and how much rounding allows. */
export function closest(input, weights) {
  const e = missing(input, weights), size = weights.reduce((s, w) => s + Math.abs(w), 0), strength = squares(input.samples);
  let [place, most] = [0, 0];
  for (let i = 0; i < weights.length; i++) { const c = inCommon(input.samples, e, i); if (!(Math.abs(c) <= Math.abs(most))) [place, most] = [i, c]; }
  return { place, most, allowed: 1e-9 * (Math.sqrt(strength * squares(input.wanted)) + size * strength), error: squares(e), room: 1e-9 * (Math.sqrt(squares(input.wanted)) + size * Math.sqrt(strength)) ** 2 };
}

/** The declared type of one step (the informative schema of the trace); `weights` is a list of numbers. */
export const EVENTS = { weight: { n: 'integer', own: 'number', cross: 'number', left: 'number' } };
const stepError = (s, n, at) => eventError(EVENTS, 'weight', s, at) ?? (Array.isArray(s.weights) && s.weights.length === n + 1 && s.weights.every(Number.isFinite) ? null : `${at}: ${JSON.stringify(s.weights)} are not ${n + 1} weights`);

const signal = (v) => Array.isArray(v) && v.length >= 1 && v.length <= 2048 && v.every((x) => within(x, -1000, 1000));

export const VALIDATORS = {
  'signal-and-wanted': {
    title: 'samples and wanted hold equally many numbers within ±1000, 1 to 2048, and the samples are not silent',
    check: (input) => (signal(input?.samples) && signal(input.wanted) && input.samples.length === input.wanted.length && squares(input.samples) > 1e-12 ? null : 'samples and wanted must be equally long, 1 to 2048 numbers within ±1000, and the samples not silent'),
  },
  'taps-to-weigh': {
    title: 'taps is a whole number from 1 to 32',
    check: (input) => (Number.isInteger(input?.taps) && within(input.taps, 1, 32) ? null : 'taps must be a whole number from 1 to 32'),
  },
};

const listed = (input, S) => {
  if (!Array.isArray(S) || S.length !== input.taps) return `${S?.length} steps for ${input.taps} weights`;
  for (let n = 0; n < S.length; n++) {
    const bad = stepError(S[n], n, `step ${n}`);
    if (bad) return bad;
    if (S[n].n !== n) return `step ${n} says it is ${S[n].n}`;
  }
  return null;
};

export const PROPERTIES = {
  'measured-in-common': {
    title: 'own and cross are what the samples have in common with themselves and with the wanted signal',
    check(input, out) {
      const bad = listed(input, out.steps);
      if (bad) return bad;
      const strength = squares(input.samples), both = Math.sqrt(strength * squares(input.wanted));
      for (const s of out.steps) {
        const [own, cross] = [inCommon(input.samples, input.samples, s.n), inCommon(input.samples, input.wanted, s.n)];
        if (!(Math.abs(s.own - own) <= 1e-9 * strength && Math.abs(s.cross - cross) <= 1e-9 * both)) return `step ${s.n}: ${s.own} and ${s.cross}, the signals have ${own} and ${cross}`;
      }
      return null;
    },
  },
  'error-has-nothing-in-common': {
    title: 'at every step the error has nothing in common with any sample the weights stand at',
    check(input, out) {
      const bad = listed(input, out.steps);
      if (bad) return bad;
      for (const s of out.steps) {
        const { place, most, allowed } = closest(input, s.weights);
        if (!(Math.abs(most) <= allowed)) return `step ${s.n}: the error still has ${most} in common with the samples ${place} places earlier`;
      }
      const last = out.steps.at(-1).weights, i = last.findIndex((w, k) => w !== out.weights?.[k]);
      return i < 0 && out.weights.length === last.length ? null : `weights ${JSON.stringify(out.weights)} are not those of the last step`;
    },
  },
  'left-is-the-squared-error': {
    title: 'left is the squared error of the weights, run over the samples, and no weight more makes it larger',
    check(input, out) {
      const bad = listed(input, out.steps);
      if (bad) return bad;
      // weights that are large against one another widen the room; what fewer weights left, or none, does not
      const energy = squares(input.wanted);
      let before = energy;
      for (const s of out.steps) {
        const { error, room } = closest(input, s.weights);
        if (!(Math.abs(s.left - error) <= room)) return `step ${s.n}: ${s.left} is said to be left, the weights leave ${error}`;
        if (!(error <= before + 1e-6 * energy)) return `step ${s.n}: the weights leave ${error}, more than the ${before} before`;
        before = Math.min(before, error);
      }
      return null;
    },
  },
};

const near = (nums, dens, v) => nums?.length === v?.length && v.every((x, k) => Math.abs(nums[k] / dens[k] - x) <= 1e-9 * (1 + Math.abs(x)));

export const ORACLES = {
  'judged-by-the-error': {
    title: 'the error of the weights against every sample they stood at, with no equation solved',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (e.taps !== i.taps || `${e.samples}` !== `${i.samples}` || `${e.wanted}` !== `${i.wanted}`) return 'expect states another filter or other signals';
      const w = (e.wNums ?? []).map((v, k) => v / e.wDens?.[k]);
      if (w.length !== i.taps) return `expects ${w.length} weights for ${i.taps} taps`;
      const { place, most, allowed, error } = closest(i, w);
      if (!(Math.abs(most) <= allowed)) return `the weights it expects leave an error that has ${most} in common with the samples ${place} places earlier`;
      return near(e.left_of?.slice(0, 1), e.left_of?.slice(1), [error]) ? null : `expects ${e.left_of?.[0]} over ${e.left_of?.[1]} to be left, the weights leave ${error}`;
    },
    matchesCase(c, out) {
      const e = c.expect, left = out.steps.at(-1).left;
      return near(e.wNums, e.wDens, out.weights) && near(e.left_of.slice(0, 1), e.left_of.slice(1), [left]) ? null : `weights ${out.weights} leaving ${left}, expected ${e.wNums} over ${e.wDens} leaving ${e.left_of.join(' over ')}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, wNums: c.expect.wNums.map((v, i) => (i ? v : v + c.expect.wDens[0])) } }; },
  },
};

export const ADAPTERS = {
  'growing-filter': {
    title: 'one weight more per frame: what was measured for it, all weights so far and the squared error left',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = stepError(s, n, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, own: s.own, cross: s.cross, weights: s.weights, left: s.left };
      });
    },
  },
};
