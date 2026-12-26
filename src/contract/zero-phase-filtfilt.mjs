// The zero-phase-filtfilt entries of the contract registries (ADR 0032): the independent judge of
// algorithms/zero-phase-filtfilt/algorithm.rhai. No section is turned over and no value is taken off: one pass in
// the plain form with its history written out, used on the recording and once more on the turned result.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** One pass of the whole row over `x`, and the largest value met in any section. */
export function onePass(x, sections, settled) {
  let size = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
  for (const [b0, b1, b2, a1, a2] of sections) {
    const row = x, y = [], was = settled ? row[0] : 0, gave = (was * (b0 + b1 + b2)) / (1 + a1 + a2);
    const X = (n) => (n < 0 ? was : row[n]), Y = (n) => (n < 0 ? gave : y[n]);
    for (let n = 0; n < row.length; n++) y.push(b0 * row[n] + b1 * X(n - 1) + b2 * X(n - 2) - a1 * Y(n - 1) - a2 * Y(n - 2));
    size = y.reduce((m, v) => Math.max(m, Math.abs(v)), size);
    x = y;
  }
  return { y: x, size };
}

/** There and back: the row of values is turned round, filtered once more, and turned round again. */
export function thereAndBack({ samples, sections, settled }) {
  const there = onePass(samples, sections, settled), back = onePass([...there.y].reverse(), sections, settled);
  return { forward: there.y, value: [...back.y].reverse(), size: Math.max(there.size, back.size) };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', forward: 'number', value: 'number' } };

const settles = (s) => Array.isArray(s) && s.length === 5 && s.every((v) => within(v, -1000, 1000)) && Math.abs(s[4]) <= 0.99999 && 1 + s[4] - Math.abs(s[3]) >= 1e-5;

export const VALIDATORS = {
  'recording-to-filter': {
    title: 'samples holds 1 to 4096 numbers within ±1e6, and settled is true or false',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) && typeof input.settled === 'boolean' ? null : 'samples must be 1 to 4096 numbers within ±1e6, and settled true or false'),
  },
  'sections-that-settle': {
    title: 'sections holds 1 to 8 rows of five numbers within ±1000, and every one settles',
    check: (input) => (Array.isArray(input?.sections) && input.sections.length >= 1 && input.sections.length <= 8 && input.sections.every(settles) ? null : 'sections must be 1 to 8 rows of five numbers within ±1000, with a2 within ±0.99999 and a1 below 1 + a2 in size by 0.00001 at least'),
  },
};

export const PROPERTIES = {
  'same-pass-from-both-ends': {
    title: 'forward is the plain filter over the samples, and value the same filter over forward from its end',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = thereAndBack(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n) return `step ${n} says it is sample ${S[n].n}`;
        for (const k of ['forward', 'value']) if (!(Math.abs(S[n][k] - want[k][n]) <= 1e-6 * want.size)) return `sample ${n}: ${k} is ${S[n][k]}, the plain filter gives ${want[k][n]}`;
      }
      return null;
    },
  },
  'first-pass-energy': {
    title: 'energy is that of the forward pass, and from silence it is what the samples have in common with the values',
    check(input, out) {
      const { forward, size } = thereAndBack(input), S = out.steps ?? [], tol = 1e-6 * size * size * input.samples.length;
      const energy = forward.reduce((s, v) => s + v * v, 0), shared = S.reduce((s, u, n) => s + u.value * input.samples[n], 0);
      if (!(Math.abs(out.energy - energy) <= 1e-6 * energy + 1e-12 * size * size)) return `an energy of ${out.energy}, the forward pass has ${energy}`;
      return input.settled || Math.abs(shared - energy) <= tol ? null : `the samples share ${shared} with the values, the forward pass has an energy of ${energy}`;
    },
  },
};

const near = (got, nums, dens) => nums?.length === got.length && got.every((v, n) => Math.abs(v - nums[n] / dens[n]) <= 1e-9 * (1 + Math.abs(v)));

export const ORACLES = {
  'plain-form-twice': {
    title: 'the plain form of the filter with its history written out, over the samples and over the turned result, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      const rows = i.sections.every((s, k) => s.every((v, j) => Math.abs(e.sections_of?.[6 * k + j] / e.sections_of?.[6 * k + 5] - v) <= 1e-12));
      if (`${e.samples}` !== `${i.samples}` || e.settled_of !== Number(i.settled) || e.sections_of?.length !== 6 * i.sections.length || !rows) return 'expect states another filter or other samples';
      const want = thereAndBack(i);
      return near(want.forward, e.forwards, e.forward_dens) && near(want.value, e.values, e.value_dens) ? null : `expects ${e.values} over ${e.value_dens}, the plain filter gives ${want.value}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return near(out.steps.map((s) => s.forward), e.forwards, e.forward_dens) && near(out.steps.map((s) => s.value), e.values, e.value_dens) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.values} over ${e.value_dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + c.expect.value_dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'both-passes-samples': {
    title: 'one sample per frame: what the forward pass gives and what both give',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, forward: s.forward, value: s.value };
      });
    },
  },
};
