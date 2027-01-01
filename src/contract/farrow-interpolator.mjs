// The farrow-interpolator entries of the contract registries (ADR 0032): the independent judge of
// algorithms/farrow-interpolator/algorithm.rhai. No filter and no power of the part: each of the four samples gets
// its weight as a product of distances to the other three, worked out anew for every delay.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The four samples around a delay at sample n, silence before the first, and how far the place is past the second. */
export function around({ samples, delays }, n) {
  const whole = Math.floor(delays[n]);
  return { from: n - whole, part: delays[n] % 1, four: [1, 0, -1, -2].map((k) => samples[n - whole + k] ?? 0) };
}

/** Lagrange's four weights for the place `part`, the samples standing at -1, 0, 1 and 2. */
export const weights = (part) => [-1, 0, 1, 2].map((own, _, all) => all.reduce((w, other) => (other === own ? w : (w * (part - other)) / (own - other)), 1));

/** What the four samples give at the delay of sample n. */
export function readAt(input, n) {
  const { part, four } = around(input, n);
  return weights(part).reduce((sum, w, k) => sum + w * four[k], 0);
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', from: 'integer', part: 'number', c0: 'number', c1: 'number', c2: 'number', c3: 'number', value: 'number' } };

const list = (v, least, most, lo, hi) => Array.isArray(v) && v.length >= least && v.length <= most && v.every((x) => Number.isFinite(x) && x >= lo && x <= hi);

export const VALIDATORS = {
  'signal-to-delay': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (list(input?.samples, 1, 4096, -1e6, 1e6) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'delay-for-every-sample': {
    title: 'delays holds one number from 1 to 2048 for every sample',
    check: (input) => (list(input?.delays, 1, 4096, 1, 2048) && input.delays.length === input.samples?.length ? null : 'delays must hold one number from 1 to 2048 for every sample'),
  },
};

const high = (four) => Math.max(...four.map(Math.abs));

export const PROPERTIES = {
  'delay-cut-in-two': {
    title: 'every step reads between the right two samples, at the part of the delay that is left',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const want = around(input, n);
        if (S[n].n !== n) return `step ${n} says it is sample ${S[n].n}`;
        if (S[n].from !== want.from || !(S[n].part >= 0 && S[n].part < 1 && Math.abs(S[n].part - want.part) <= 1e-12)) return `sample ${n} reads ${S[n].part} past sample ${S[n].from}, a delay of ${input.delays[n]} leads ${want.part} past ${want.from}`;
      }
      return null;
    },
  },
  'cubic-through-four-samples': {
    title: 'the cubic with the coefficients c0 to c3 goes through the four samples around the place',
    check(input, out) {
      for (const [n, s] of (out.steps ?? []).entries()) {
        const { four } = around(input, n);
        for (const [k, v] of four.entries()) {
          const x = k - 1, got = s.c0 + s.c1 * x + s.c2 * x ** 2 + s.c3 * x ** 3;
          if (!(Math.abs(got - v) <= 1e-9 * high(four))) return `sample ${n}: at ${x} the cubic is ${got}, the sample there is ${v}`;
        }
      }
      return null;
    },
  },
  'read-with-the-weights-of-the-delay': {
    title: 'every value is the four samples in the weights that belong to its delay',
    check(input, out) {
      for (const [n, s] of (out.steps ?? []).entries()) {
        const want = readAt(input, n);
        if (!(Math.abs(s.value - want) <= 1e-9 * high(around(input, n).four))) return `sample ${n} is ${s.value}, the weights of its delay give ${want}`;
      }
      return null;
    },
  },
};

const near = (got, nums, dens) => nums?.length === got.length && got.every((v, n) => Math.abs(v - nums[n] / dens?.[n]) <= 1e-9 * (1 + Math.abs(v)));

export const ORACLES = {
  'weights-for-every-delay': {
    title: 'the four weights of Lagrange as products of distances, worked out anew at every sample, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (e.delays_of?.length !== i.delays.length || i.delays.some((d, n) => Math.abs(d - e.delays_of[n] / e.over) > 1e-12)) return 'expect states other delays';
      const want = i.samples.map((_, n) => readAt(i, n));
      return near(want, e.values, e.value_dens) ? null : `expects ${e.values} over ${e.value_dens}, the weights give ${want}`;
    },
    matchesCase(c, out) {
      const got = out.steps.map((s) => s.value);
      return near(got, c.expect.values, c.expect.value_dens) ? null : `values ${got}, expected ${c.expect.values} over ${c.expect.value_dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + c.expect.value_dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'moving-delay-samples': {
    title: 'one sample per frame: where the delay leads, the cubic there and what it gives',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, from: s.from, part: s.part, c0: s.c0, c1: s.c1, c2: s.c2, c3: s.c3, value: s.value };
      });
    },
  },
};
