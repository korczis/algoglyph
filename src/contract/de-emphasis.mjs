// The de-emphasis entries of the contract registries (ADR 0032): the independent judge of
// algorithms/de-emphasis/algorithm.rhai. The receiver's output is a sum of all the samples so far under
// weights that shrink by one factor; it is added up here from the oldest sample, with no recursion on an
// output. The station's side is judged by that sum over its answer, which must give its input back.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** The time constant in samples. */
export const constantOf = (input) => (input.tau * input.sample_rate) / 1e6;

/** What the receiver makes of x with a constant of d samples: every sample so far, under its weight. */
export function received(x, d) {
  const keep = d / (1 + d);
  return x.map((_, n) => {
    let sum = 0;
    for (let j = n; j >= 0; j--) sum += keep ** j * x[n - j];
    return sum / (1 + d);
  });
}

const loudest = (input) => input.samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', change: 'number', value: 'number' } };

export const VALIDATORS = {
  'samples-to-emphasise': {
    title: 'samples holds 1 to 1024 numbers within ±1e6, and boost is true or false',
    check(input) {
      if (typeof input?.boost !== 'boolean') return 'boost must be true or false';
      const s = input.samples;
      return Array.isArray(s) && s.length >= 1 && s.length <= 1024 && s.every((x) => within(x, -1e6, 1e6)) ? null : 'samples must hold 1 to 1024 numbers within ±1e6';
    },
  },
  'rate-and-time-constant': {
    title: 'sample_rate is a number from 1000 to 1e7 and tau one from 1 to 1000',
    check: (input) => (within(input?.sample_rate, 1000, 1e7) && within(input.tau, 1, 1000) ? null : 'sample_rate must be 1000 to 1e7 and tau 1 to 1000'),
  },
};

export const PROPERTIES = {
  'one-value-a-sample': {
    title: 'there is one step a sample, in order, and its change is its value less the one before',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const before = S[n - 1]?.value ?? 0, change = S[n].value - before;
        if (S[n].n !== n || Math.abs(S[n].change - change) > 1e-12 * (Math.abs(S[n].value) + Math.abs(before))) return `step ${n}: change ${S[n].change}, the values changed by ${change}`;
      }
      return null;
    },
  },
  'the-two-sides-undo-each-other': {
    title: 'the receiver’s values are the weighted sum of all the samples so far, and that sum over the station’s values is what it was given',
    check(input, out) {
      const d = constantOf(input), values = (out.steps ?? []).map((s) => s.value);
      const [got, want] = input.boost ? [received(values, d), input.samples] : [values, received(input.samples, d)];
      // every weight is above zero, so the sum of the sizes is what a sum may be off by a part of
      const sizes = received((input.boost ? values : input.samples).map(Math.abs), d);
      const at = want.findIndex((w, n) => !(Math.abs(got[n] - w) <= 1e-11 * sizes[n]));
      return at < 0 ? null : `step ${at}: ${got[at]}, not ${want[at]}`;
    },
  },
  'share-and-corner': {
    title: 'keep is the share of the output before that stays, corner the frequency 1/(2π·tau)',
    check(input, out) {
      const d = constantOf(input), corner = 1e6 / (2 * Math.PI * input.tau);
      return Math.abs(out.keep - d / (1 + d)) <= 1e-13 && Math.abs(out.corner - corner) <= 1e-12 * corner ? null : `keep ${out.keep} and corner ${out.corner}, not ${d / (1 + d)} and ${corner}`;
    },
  },
};

export const ORACLES = {
  'weights-that-shrink': {
    title: 'the receiver’s output added up from every sample so far under its weight, and the station’s undone by it, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const { values, up, p, q } = c.expect ?? {}, d = constantOf(c.input);
      if (p / q !== d || (up === 1) !== c.input.boost) return `a constant of ${p}/${q} samples, the input has ${d}`;
      const own = values?.map((v, n) => (up ? v / q : v / (p + q) ** (n + 1)));
      const [got, want] = up ? [received(own, d), c.input.samples] : [own, received(c.input.samples, d)];
      return got.length === want.length && want.every((w, n) => Math.abs(got[n] - w) <= 1e-12 * (1 + d) * loudest(c.input)) ? null : `expects ${values}, which stand for ${got}, not ${want}`;
    },
    matchesCase(c, out) {
      const { values, up, p, q } = c.expect, got = out.steps.map((s, n) => s.value * (up ? q : (p + q) ** (n + 1)));
      return got.length === values.length && got.every((v, n) => Math.abs(v - values[n]) <= 1e-12 * Math.max(1, ...values.map(Math.abs))) ? null : `values ${got}, expected ${values}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v) => v + 1) } }; },
  },
};

export const ADAPTERS = {
  'emphasis-samples': {
    title: 'one sample per frame: the value, and what changed since the one before',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { n: s.n, change: s.change, value: s.value };
      });
    },
  },
};
