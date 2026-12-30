// The savitzky-golay entries of the contract registries (ADR 0032): the independent judge of
// algorithms/savitzky-golay/algorithm.rhai. It has no weights ready: it fits the polynomial to every window
// by the normal equations, solved by elimination. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** The coefficients of the best fit, in powers of the place measured from the middle in halves of the window. */
export function fit(window, degree) {
  const h = (window.length - 1) / 2, at = (i) => (i - h) / h, size = degree + 1;
  const A = Array.from({ length: size }, (_, r) => [...Array.from({ length: size }, (_, c) => window.reduce((s, _, i) => s + at(i) ** (r + c), 0)), window.reduce((s, y, i) => s + y * at(i) ** r, 0)]);
  for (let c = 0; c < size; c++) {
    let p = c;
    for (let r = c + 1; r < size; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    for (let r = 0; r < size; r++) if (r !== c) { const f = A[r][c] / A[c][c]; A[r] = A[r].map((v, k) => v - f * A[c][k]); }
  }
  return A.map((r, i) => r[size] / r[i]);
}

const valueAt = (p, u) => p.reduceRight((s, c) => c + u * s, 0);
const startOf = ({ samples, half }, n) => Math.min(Math.max(n - half, 0), samples.length - 2 * half - 1);

/** Every value of the filter, one fit a window. */
export function fitted(input) {
  const { samples, half, degree } = input, fits = new Map();
  return samples.map((_, n) => {
    const s = startOf(input, n);
    if (!fits.has(s)) fits.set(s, fit(samples.slice(s, s + 2 * half + 1), degree));
    return valueAt(fits.get(s), (n - s - half) / half);
  });
}

/** The weights of the middle: what the fit makes of one click at every place. */
export const weightsOf = (half, degree) => Array.from({ length: 2 * half + 1 }, (_, i) => fit(Array.from({ length: 2 * half + 1 }, (_, k) => (k === i ? 1 : 0)), degree)[0]);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', start: 'integer', value: 'number', moved: 'number' } };

export const VALIDATORS = {
  'samples-that-fill-a-window': {
    title: 'samples holds 3 to 1024 numbers within ±1e6, half is from 1 to 25, and the window of 2 half + 1 fits the signal',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length <= 1024 && input.samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) && Number.isInteger(input.half) && input.half >= 1 && input.half <= 25 && input.samples.length >= 2 * input.half + 1 ? null : 'samples must be numbers within ±1e6, at most 1024 and no fewer than the window of 2 half + 1, with half from 1 to 25'),
  },
  'degree-below-the-width': {
    title: 'degree is a whole number from 0 to 6 and below the width of the window',
    check: (input) => (Number.isInteger(input?.degree) && input.degree >= 0 && input.degree <= 6 && input.degree < 2 * input.half + 1 ? null : 'degree must be a whole number from 0 to 6, below 2 half + 1'),
  },
};

export const PROPERTIES = {
  'values-of-the-best-fit': {
    title: 'every value is that of the polynomial fitted to its window at the place of the sample',
    check(input, out) {
      const S = out.steps, x = input.samples, tol = 1e-8 * x.reduce((m, v) => Math.max(m, Math.abs(v)), 0);
      if (!Array.isArray(S) || S.length !== x.length) return `${S?.length} steps for ${x.length} samples`;
      const want = fitted(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || S[n].start !== startOf(input, n)) return `step ${n}: the window of sample ${S[n].n} is said to start at ${S[n].start}, not ${startOf(input, n)}`;
        if (!near(S[n].value, want[n], tol) || !near(S[n].moved, want[n] - x[n], tol)) return `sample ${n}: ${S[n].value}, moved ${S[n].moved}; the fit gives ${want[n]}`;
      }
      return null;
    },
  },
  'weights-of-one-click': {
    title: 'the weights are what the fit makes of one click at every place, and noise the sum of their squares',
    check(input, out) {
      const want = weightsOf(input.half, input.degree), bad = want.findIndex((v, i) => !near(out.weights?.[i], v, 1e-9));
      if (bad >= 0 || out.weights.length !== want.length) return `weight ${bad}: ${out.weights?.[bad]}, a click there gives ${want[bad]}`;
      const noise = want.reduce((s, v) => s + v * v, 0);
      return near(out.noise, noise, 1e-9) ? null : `noise ${out.noise}, the squares add up to ${noise}`;
    },
  },
};

export const ORACLES = {
  'a-fit-for-every-window': {
    title: 'the normal equations of every window solved anew, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, { samples, half, degree } = c.input;
      if (e.half !== half || e.degree !== degree || `${e.samples}` !== `${samples}` || e.fits?.length !== samples.length - 2 * half) return 'expect states another filter or other samples';
      const want = fitted(c.input);
      return e.nums?.length === want.length && want.every((v, n) => near(e.nums[n] / e.den, v, 1e-8)) ? null : `expects ${e.nums} over ${e.den}, the fits give ${want}`;
    },
    matchesCase(c, out) {
      return out.steps.length === c.expect.nums.length && out.steps.every((s, n) => near(s.value, c.expect.nums[n] / c.expect.den, 1e-8)) ? null : `values ${out.steps.map((s) => s.value)}, expected ${c.expect.nums} over ${c.expect.den}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.den)) } }; },
  },
};

export const ADAPTERS = {
  'fitted-values': {
    title: 'one sample per frame: where its window starts, the value and by how much the sample was moved',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, start: s.start, value: s.value, moved: s.moved };
      });
    },
  },
};
