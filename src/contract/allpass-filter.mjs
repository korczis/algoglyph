// The allpass-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/allpass-filter/algorithm.rhai. It keeps no line and feeds nothing back: the answer to one click is
// known in closed form, and every value is the sum of the answers to all samples so far.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** Every value as a sum over the samples a whole number of delays ago. */
export function folded({ samples, gain, delay }) {
  return samples.map((x, n) => {
    let sum = -gain * x;
    for (let k = 1, w = 1 - gain * gain; k * delay <= n && Math.abs(w) > 1e-18; k++, w *= gain) sum += w * samples[n - k * delay];
    return sum;
  });
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', end: 'number', fed: 'number', value: 'number' } };

export const VALIDATORS = {
  'samples-to-pass': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'gain-below-one-and-a-line': {
    title: 'gain is from -0.999 to 0.999 and delay a whole number from 1 to 1024',
    check: (input) => (within(input?.gain, -0.999, 0.999) && Number.isInteger(input.delay) && within(input.delay, 1, 1024) ? null : 'gain must be from -0.999 to 0.999 and delay a whole number from 1 to 1024'),
  },
};

const loudest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

export const PROPERTIES = {
  'sum-of-the-clicks': {
    title: 'every value is the sum of the known answers to the samples before it',
    check(input, out) {
      const S = out.steps, tol = (1e-8 * loudest(input.samples)) / (1 - Math.abs(input.gain));
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = folded(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || !(Math.abs(S[n].value - want[n]) <= tol)) return `sample ${n}: ${S[n].value}, the clicks add up to ${want[n]}`;
        const fed = (S[n].end - S[n].value) / (input.gain || 1);
        if (input.gain ? !(Math.abs(input.gain * (fed - S[n].fed)) <= tol) : S[n].fed !== input.samples[n]) return `sample ${n}: ${S[n].fed} is said to be fed in, the value tells of ${fed}`;
      }
      return null;
    },
  },
  'no-energy-lost': {
    title: 'the energy that came in is the energy that went out and the energy held',
    check(input, out) {
      const came = input.samples.reduce((s, v) => s + v * v, 0), went = (out.steps ?? []).reduce((s, u) => s + u.value * u.value, 0);
      return out.held >= 0 && Math.abs(came - went - out.held) <= 1e-8 * came ? null : `${came} came in, ${went} went out and ${out.held} is said to be held`;
    },
  },
};

export const ORACLES = {
  'clicks-added-up': {
    title: 'the closed answer to one click, added up over the signal, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (e.delay !== i.delay || `${e.samples}` !== `${i.samples}` || Math.abs(e.gain_of?.[0] / e.gain_of?.[1] - i.gain) > 1e-12) return 'expect states another filter or other samples';
      const want = folded(i);
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the clicks add up to ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.nums.length && out.steps.every((s, n) => Math.abs(s.value - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(s.value))) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'line-samples': {
    title: 'one sample per frame: the end of the line, what is fed in and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, end: s.end, fed: s.fed, value: s.value };
      });
    },
  },
};
