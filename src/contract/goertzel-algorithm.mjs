// The goertzel-algorithm entries of the contract registries (ADR 0032): the independent judge of
// algorithms/goertzel-algorithm/algorithm.rhai. The transform at the asked frequency is summed by its
// definition with the host's sine and cosine, and the recursion is replayed; none of it calls the
// package's check() or its series. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
/** What rounding may do, as a part of the most |X|² can be, N·Σx². */
export const SLACK = 1e-9;

export const omega = (input) => (2 * Math.PI * input.frequency) / input.sample_rate;
export const energy = (samples) => samples.reduce((e, x) => e + x * x, 0);

/** |Σ x[n]·e^(−jωn)|², one sine and one cosine a sample. */
export function direct(samples, w) {
  let re = 0, im = 0;
  samples.forEach((x, n) => { re += x * Math.cos(w * n); im -= x * Math.sin(w * n); });
  return re * re + im * im;
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', x: 'number', s: 'number' } };

export const VALIDATORS = {
  'block-of-samples': {
    title: 'samples is a list of 2 to 512 numbers within ±1e6',
    check(input) {
      const x = input?.samples;
      if (!Array.isArray(x) || x.length < 2 || x.length > 512) return 'samples must be a list of 2 to 512 numbers';
      return x.every((v) => isNum(v) && Math.abs(v) <= 1e6) ? null : 'every sample must be a number within ±1e6';
    },
  },
  'frequency-below-nyquist': {
    title: 'sample_rate is a number 1..1e9 and frequency a number from 1e-6 to below half of it',
    check(input) {
      if (!isNum(input?.sample_rate) || input.sample_rate < 1 || input.sample_rate > 1e9) return 'sample_rate must be a number from 1 to 1e9';
      return isNum(input.frequency) && input.frequency >= 1e-6 && input.frequency * 2 < input.sample_rate ? null : 'frequency must be a number from 1e-6 to below half the sample rate';
    },
  },
};

export const PROPERTIES = {
  'power-is-the-transform': {
    title: 'power is |Σ x[n]·e^(−jωn)|², summed by its definition with the host\'s sine and cosine',
    check(input, out) {
      const want = direct(input.samples, omega(input)), slack = SLACK * input.samples.length * energy(input.samples);
      return isNum(out.power) && out.power >= 0 && Math.abs(out.power - want) <= slack ? null : `power ${out.power}, the definition gives ${want}`;
    },
  },
  'coefficient-is-twice-the-cosine': {
    title: 'coefficient is 2·cos ω',
    check(input, out) {
      const want = 2 * Math.cos(omega(input));
      return isNum(out.coefficient) && Math.abs(out.coefficient - want) <= 1e-14 ? null : `coefficient ${out.coefficient}, 2·cos ω is ${want}`;
    },
  },
  'readings-follow-from-power': {
    title: 'amplitude is 2·√power/N and share is 2·power/(N·Σx²), 0 for an empty block',
    check(input, out) {
      const N = input.samples.length, e = energy(input.samples);
      const amplitude = (2 * Math.sqrt(out.power)) / N, share = e > 0 ? (2 * out.power) / (N * e) : 0;
      if (!isNum(out.amplitude) || Math.abs(out.amplitude - amplitude) > 1e-12 * amplitude) return `amplitude ${out.amplitude}, 2·√power/N is ${amplitude}`;
      return isNum(out.share) && Math.abs(out.share - share) <= 1e-12 * share ? null : `share ${out.share}, 2·power/(N·Σx²) is ${share}`;
    },
  },
  'steps-are-the-recursion': {
    title: 'there is one step a sample, in order, each s[n] = x[n] + c·s[n−1] − s[n−2] from rest, and the last two give the power',
    check(input, out) {
      const S = out.steps, x = input.samples, c = out.coefficient;
      if (!Array.isArray(S) || S.length !== x.length) return `${S?.length} steps for ${x.length} samples`;
      let s1 = 0, s2 = 0;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const want = x[n] + c * s1 - s2;
        if (S[n].n !== n || S[n].x !== x[n] || S[n].s !== want) return `step ${n}: s = ${S[n].s}, the recursion gives ${want}`;
        s2 = s1; s1 = want;
      }
      const power = Math.max(s1 * s1 + s2 * s2 - c * s1 * s2, 0);
      return Math.abs(out.power - power) <= SLACK * x.length * energy(x) ? null : `power ${out.power}, the last two values give ${power}`;
    },
  },
};

export const ORACLES = {
  'direct-transform': {
    title: 'the transform at the asked frequency summed by its definition with the host\'s sine and cosine, and a replay of the recursion, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the definition, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const { samples } = c.input, w = omega(c.input);
      if (!Number.isInteger(c.expect?.coefficient) || !Number.isInteger(c.expect.power)) return 'the case expects no whole coefficient and power';
      if (Math.abs(c.expect.coefficient - 2 * Math.cos(w)) > 1e-14) return `expects the coefficient ${c.expect.coefficient}, 2·cos ω is ${2 * Math.cos(w)}`;
      const want = direct(samples, w);
      return Math.abs(c.expect.power - want) <= SLACK * samples.length * energy(samples) ? null : `expects the power ${c.expect.power}, the definition gives ${want}`;
    },
    matchesCase(c, out) {
      const slack = SLACK * c.input.samples.length * energy(c.input.samples);
      if (!(Math.abs(out.power - c.expect.power) <= slack)) return `power ${out.power}, expected ${c.expect.power}`;
      return Math.abs(out.coefficient - c.expect.coefficient) <= 1e-14 ? null : `coefficient ${out.coefficient}, expected ${c.expect.coefficient}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, power: c.expect.power + 1 + c.input.samples.length * energy(c.input.samples) } }; },
  },
};

export const ADAPTERS = {
  'recursion-samples': {
    title: 'one sample per frame: the sample x[n] and the recursion\'s s[n] after it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { n: s.n, x: s.x, s: s.s };
      });
    },
  },
};
