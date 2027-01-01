// The halfband-decimation entries of the contract registries (ADR 0032): the independent judge of
// algorithms/halfband-decimation/algorithm.rhai. The filter is written out with its zeros and laid over
// the samples; it knows nothing of the pairs and calls nothing of the package. Discovered by
// src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const numbers = (v, most) => Array.isArray(v) && v.length >= 1 && v.length <= most && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);

/** The whole filter: a half in the middle, the side to either side of it, zeros between. */
export function wholeFilter(side) {
  const h = Array(4 * side.length - 1).fill(0), mid = 2 * side.length - 1;
  h[mid] = 0.5;
  side.forEach((c, k) => { h[mid - 2 * k - 1] = c; h[mid + 2 * k + 1] = c; });
  return h;
}

/** Every second value of the whole filter over the samples. */
export function halved({ samples, side }) {
  const h = wholeFilter(side), out = [];
  for (let n = 1; n < samples.length; n += 2) out.push(h.reduce((s, c, j) => (j <= n ? s + c * samples[n - j] : s), 0));
  return out;
}

const magnitude = (v) => v.reduce((s, x) => s + Math.abs(x), 0);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { output: { m: 'integer', centre: 'number', pairs: 'number', value: 'number' } };

export const VALIDATORS = {
  'a-signal-to-halve': {
    title: 'samples holds 1 to 1024 numbers within ±1e6',
    check: (input) => (numbers(input?.samples, 1024) ? null : 'samples must hold 1 to 1024 numbers within ±1e6'),
  },
  'one-side-of-the-filter': {
    title: 'side holds 1 to 64 numbers within ±1e6',
    check: (input) => (numbers(input?.side, 64) ? null : 'side must hold 1 to 64 numbers within ±1e6'),
  },
};

export const PROPERTIES = {
  'one-output-a-pair': {
    title: 'there is one step for every two samples, in order, with the sample in the middle of the filter',
    check(input, out) {
      const S = out.steps, want = Math.floor(input.samples.length / 2), back = 2 * input.side.length - 1;
      if (!Array.isArray(S) || S.length !== want) return `${S?.length} outputs for ${want} pairs`;
      for (let m = 0; m < S.length; m++) {
        const bad = eventError(EVENTS, 'output', S[m], `step ${m}`);
        if (bad) return bad;
        const mid = input.samples[2 * m + 1 - back] ?? 0;
        if (S[m].m !== m || S[m].centre !== mid) return `step ${m}: the sample ${S[m].centre} in the middle, not ${mid}`;
      }
      return null;
    },
  },
  'values-are-the-whole-filter': {
    title: 'every value is that of the whole filter with its zeros, and is half of the middle sample and the pairs',
    check(input, out) {
      const want = halved(input);
      // what a value may be off by is a part of its own terms
      const sizes = halved({ samples: input.samples.map(Math.abs), side: input.side.map(Math.abs) });
      const at = want.findIndex((w, m) => {
        const s = out.steps?.[m], slack = 1e-12 * sizes[m];
        return !(Math.abs(s?.value - w) <= slack && Math.abs(s.centre / 2 + s.pairs - w) <= slack);
      });
      return at < 0 ? null : `step ${at}: value ${out.steps?.[at]?.value}, the whole filter gives ${want[at]}`;
    },
  },
  'gains-add-up-to-one': {
    title: 'passes is the sum of the whole filter, stops its alternating sum, and the two add up to one',
    check(input, out) {
      const h = wholeFilter(input.side), slack = 1e-12 * magnitude(h), alternating = h.reduce((s, c, j) => s + (j % 2 ? c : -c), 0);
      const passes = h.reduce((s, c) => s + c, 0);
      return Math.abs(out.passes - passes) <= slack && Math.abs(out.stops - alternating) <= slack && Math.abs(out.passes + out.stops - 1) <= slack
        ? null : `gains ${out.passes} and ${out.stops}, the filter's are ${passes} and ${alternating}`;
    },
  },
  'half-the-products-and-half-again': {
    title: 'multiplications is one for every coefficient given and one for the middle, whole the length of the filter',
    check(input, out) {
      const h = wholeFilter(input.side);
      return out.multiplications === input.side.length + 1 && out.whole === h.length ? null : `${out.multiplications} of ${out.whole} multiplications, not ${input.side.length + 1} of ${h.length}`;
    },
  },
};

export const ORACLES = {
  'filter-with-its-zeros': {
    title: 'the filter written out with its zeros and laid over the samples, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const { values, scale, mid, nums } = c.expect ?? {};
      if (mid * 2 !== scale || `${nums?.map((v) => v / scale)}` !== `${c.input.side}`) return 'the whole-number coefficients are not those of the input';
      const want = halved(c.input);
      return values?.length === want.length && want.every((w, m) => w * scale === values[m]) ? null : `expects ${values} / ${scale}, the whole filter gives ${want}`;
    },
    matchesCase(c, out) {
      const got = out.steps.map((s) => s.value * c.expect.scale);
      return got.length === c.expect.values.length && got.every((v, m) => v === c.expect.values[m]) ? null : `values ${got}, expected ${c.expect.values}, over ${c.expect.scale}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v) => v + 1) } }; },
  },
};

export const ADAPTERS = {
  'halved-outputs': {
    title: 'one output per frame: the sample in the middle of the filter, what the pairs add, and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'output', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { m: s.m, centre: s.centre, pairs: s.pairs, value: s.value };
      });
    },
  },
};
