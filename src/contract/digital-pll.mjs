// The digital-pll entries of the contract registries (ADR 0032): the independent judge of
// algorithms/digital-pll/algorithm.rhai. Every sample's angle is the host's arctangent, and the loop is
// run on angles alone, with no sine and no turned sample; none of it calls the package's check().
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const samples = (v) => Array.isArray(v) && v.length >= 1 && v.length <= 512 && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);
/** A phase brought to within half a turn of zero. */
export const wrap = (v) => v - Math.floor(v + 0.5);
/** How far two phases lie apart round the circle. */
const apart = (a, b) => Math.abs(wrap(a - b));

/** The loop on the host's angles: phase, error and frequency (in turns a sample) at every sample, and after the last. */
export function follow(input) {
  let f = input.start / input.sample_rate, phase = 0;
  const steps = input.i.map((re, n) => {
    const im = input.q[n], error = re === 0 && im === 0 ? 0 : wrap(Math.atan2(im, re) / (2 * Math.PI) - phase), at = { phase, error, frequency: f };
    f += input.ki * error;
    phase = wrap(phase + f + input.kp * error);
    return at;
  });
  return { steps, frequency: f };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', phase: 'number', error: 'number', frequency: 'number' } };

export const VALIDATORS = {
  'tone-in-pairs': {
    title: 'i and q hold 1 to 512 numbers within ±1e6, one of each for every sample',
    check(input) {
      if (!samples(input?.i) || !samples(input?.q)) return 'i and q must each hold 1 to 512 numbers within ±1e6';
      return input.i.length === input.q.length ? null : 'i and q must be equally long';
    },
  },
  'gains-that-hold': {
    title: 'kp is above 0 and below 2, ki above 0, and 2·kp + ki below 4, where the loop is stable',
    check({ kp, ki } = {}) { return kp > 0 && kp < 2 && ki > 0 && 2 * kp + ki < 4 ? null : 'the gains must satisfy 0 < kp < 2, ki > 0 and 2·kp + ki < 4'; },
  },
  'start-within-the-band': {
    title: 'sample_rate is 1..1e9 and start at most half of it, either way',
    check(input) {
      if (!(input?.sample_rate >= 1 && input.sample_rate <= 1e9)) return 'sample_rate must be a number from 1 to 1e9';
      return Math.abs(input.start) <= input.sample_rate / 2 ? null : 'start must lie within half of the sample rate';
    },
  },
};

// an error half a turn wide may fall on either side of the circle's cut, and the loop goes the other way after it
const undecided = (steps) => steps.findIndex((s) => Math.abs(s.error) > 0.5 - 1e-6);
const SLACK = 1e-8;

export const PROPERTIES = {
  'errors-are-the-angle-left': {
    title: 'there is one step a sample, in order, and its error is the sample\'s angle less the oscillator\'s phase, the short way round',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.i.length) return `${S?.length} steps for ${input.i.length} samples`;
      // half a turn either way is one angle and two errors; from a phase of zero the sample alone says which
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const none = input.i[n] === 0 && input.q[n] === 0, want = none ? 0 : Math.atan2(input.q[n], input.i[n]) / (2 * Math.PI) - S[n].phase;
        if (S[n].n !== n || Math.abs(S[n].error) > 0.5 || (none ? S[n].error !== 0 : (S[n].phase === 0 ? Math.abs(S[n].error - want) : apart(S[n].error, want)) > 1e-12)) return `step ${n}: error ${S[n].error}, the angle left is ${wrap(want)}`;
      }
      return null;
    },
  },
  'phases-follow-the-gains': {
    title: 'phase and frequency at every sample are those of a loop run on the host\'s angles alone',
    check(input, out) {
      const want = follow(input).steps, end = undecided(want), S = out.steps ?? [];
      for (let n = 0; n < S.length && (end < 0 || n <= end); n++) {
        if (apart(S[n].phase, want[n].phase) > SLACK) return `step ${n}: phase ${S[n].phase}, the loop is at ${want[n].phase}`;
        if (Math.abs(S[n].frequency / input.sample_rate - want[n].frequency) > SLACK) return `step ${n}: frequency ${S[n].frequency}, the loop has ${want[n].frequency * input.sample_rate}`;
      }
      return null;
    },
  },
  'frequency-is-the-sum-of-errors': {
    title: 'the frequency found is the start plus ki times every error added up',
    check(input, out) {
      const sum = (out.steps ?? []).reduce((s, x) => s + x.error, 0), want = input.start + input.ki * sum * input.sample_rate;
      return Math.abs(out.frequency - want) <= 1e-10 * input.sample_rate ? null : `frequency ${out.frequency}, the errors add up to ${want}`;
    },
  },
  'damping-and-settling': {
    title: 'the damping is kp over twice the root of ki, and settled counts the last samples whose error is within a hundredth of a turn',
    check(input, out) {
      const zeta = input.kp / (2 * Math.sqrt(input.ki)), S = out.steps ?? [];
      if (!(Math.abs(out.damping - zeta) <= 1e-12 * zeta)) return `damping ${out.damping}, the gains give ${zeta}`;
      const calm = S.length - 1 - S.findLastIndex((s) => Math.abs(s.error) > 0.01);
      return out.settled === calm ? null : `settled ${out.settled}, the last ${calm} errors are small`;
    },
  },
};

export const ORACLES = {
  'loop-on-angles': {
    title: 'the loop run on the host\'s arctangent of every sample, without an oscillator\'s sine, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const { expect: x, input } = c, last = follow(input).steps.at(-1);
      if (x.n !== input.i.length - 1 || x.p / x.g !== input.kp || x.gi / x.g !== input.ki) return 'states other samples or gains than its input';
      if (Math.abs(last.error - x.error / x.scale) > 1e-12) return `expects the error ${x.error / x.scale}, the loop has ${last.error}`;
      return Math.abs(last.frequency - x.frequency / x.scale) <= 1e-12 ? null : `expects the frequency ${x.frequency / x.scale}, the loop has ${last.frequency}`;
    },
    matchesCase(c, out) {
      const last = out.steps.at(-1), { error, frequency, scale } = c.expect;
      if (!(Math.abs(last.error - error / scale) <= 1e-12)) return `error ${last.error}, expected ${error / scale}`;
      return Math.abs(last.frequency / c.input.sample_rate - frequency / scale) <= 1e-12 ? null : `frequency ${last.frequency}, expected ${frequency / scale}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, frequency: c.expect.frequency + c.expect.scale } }; },
  },
};

export const ADAPTERS = {
  'loop-samples': {
    title: 'one sample per frame: the oscillator\'s phase, the error seen there and the frequency held, before the correction',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { n: s.n, phase: s.phase, error: s.error, frequency: s.frequency };
      });
    },
  },
};
