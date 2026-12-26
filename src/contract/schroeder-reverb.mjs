// The schroeder-reverb entries of the contract registries (ADR 0032): the independent judge of
// algorithms/schroeder-reverb/algorithm.rhai. Nothing is fed back: what a click leaves behind in the combs and in
// an allpass filter is known in closed form, and every value is the sum of what all samples so far have left.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const delays = (v, least, most) => Array.isArray(v) && v.length >= least && v.length <= most && v.every((d) => Number.isInteger(d) && within(d, 1, 2048));
const loudest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
const energy = (v) => v.reduce((s, x) => s + x * x, 0);

/** The echoes of `x` after every whole number of delays: `direct` at once, then `first`, each next one `gain` times it. */
const left = (x, delay, direct, first, gain) => x.map((v, n) => {
  let sum = direct * v;
  for (let k = 1, w = first; k * delay <= n && Math.abs(w) > 1e-18; k++, w *= gain) sum += w * x[n - k * delay];
  return sum;
});

/** The mean of the combs and the value for every sample, and how loud it gets on the way. */
export function hall({ samples, combs, allpasses, decay, gain }) {
  const ring = new Array(samples.length).fill(0);
  let loud = 0;
  for (const d of combs) {
    const y = left(samples, d, 1, decay ** d, decay ** d);
    loud = Math.max(loud, loudest(y));
    y.forEach((v, n) => { ring[n] += v / combs.length; });
  }
  let value = ring;
  for (const d of allpasses) {
    value = left(value, d, -gain, 1 - gain * gain, gain);
    loud = Math.max(loud, loudest(value));
  }
  return { ring, value, loud };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', ring: 'number', value: 'number' } };

export const VALIDATORS = {
  'dry-sound': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'delays-of-the-hall': {
    title: 'combs holds 1 to 8 and allpasses up to 4 whole numbers from 1 to 2048',
    check: (input) => (delays(input?.combs, 1, 8) && delays(input.allpasses, 0, 4) ? null : 'combs must be 1 to 8 and allpasses at most 4 whole numbers from 1 to 2048'),
  },
  'decay-and-reverb-gain': {
    title: 'decay is from 0 to 0.99999 and gain from -0.99 to 0.99',
    check: (input) => (within(input?.decay, 0, 0.99999) && within(input.gain, -0.99, 0.99) ? null : 'decay must be from 0 to 0.99999 and gain from -0.99 to 0.99'),
  },
};

export const PROPERTIES = {
  'hall-of-added-echoes': {
    title: 'every value is the sum of what the samples before it have left in the combs and the allpass filters',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = hall(input), tol = 1e-8 * want.loud;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || !(Math.abs(S[n].ring - want.ring[n]) <= tol)) return `sample ${n}: the combs are said to give ${S[n].ring}, their echoes add up to ${want.ring[n]}`;
        if (!(Math.abs(S[n].value - want.value[n]) <= tol)) return `sample ${n}: ${S[n].value}, the echoes add up to ${want.value[n]}`;
      }
      return null;
    },
  },
  'combs-die-together': {
    title: 'every comb has the decay to the power of its delay for a gain, and the tail ends at a thousandth',
    check(input, out) {
      const want = input.combs.map((d) => input.decay ** d);
      if (out.gains?.length !== want.length || !want.every((g, i) => Math.abs(out.gains[i] - g) <= 1e-12)) return `gains ${out.gains}, the decay gives ${want}`;
      return input.decay === 0 ? (out.tail === 0 ? null : `a tail of ${out.tail} without a decay`)
        : Math.abs(input.decay ** out.tail - 1e-3) <= 1e-9 ? null : `after ${out.tail} samples ${input.decay ** out.tail} is left, not a thousandth`;
    },
  },
  'allpasses-add-no-energy': {
    title: 'no more energy comes out of the allpass filters than went in',
    check(_input, out) {
      const went = energy((out.steps ?? []).map((s) => s.ring)), came = energy((out.steps ?? []).map((s) => s.value));
      return came <= went * (1 + 1e-9) ? null : `${went} went into the allpass filters and ${came} came out`;
    },
  },
};

export const ORACLES = {
  'clicks-in-a-hall': {
    title: 'what one click leaves in the reverberator, in closed form, added up over the sound, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (pair, v) => Math.abs(pair?.[0] / pair?.[1] - v) <= 1e-12;
      if (['samples', 'combs', 'allpasses'].some((k) => `${e[k]}` !== `${i[k]}`) || !is(e.decay_of, i.decay) || !is(e.gain_of, i.gain)) return 'expect states another hall or other samples';
      const want = hall(i).value;
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the echoes add up to ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.nums.length && out.steps.every((s, n) => Math.abs(s.value - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(s.value))) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'hall-samples': {
    title: 'one sample per frame: the mean of the combs and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, ring: s.ring, value: s.value };
      });
    },
  },
};
