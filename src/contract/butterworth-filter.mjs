// The butterworth-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/butterworth-filter/algorithm.rhai. It knows no sections: it takes the poles off the circle as
// complex numbers, multiplies them into one ratio of polynomials for the whole filter, and holds both the
// sections and the signal against that. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const near = (a, b, tol) => Math.abs(a - b) <= tol;
const times = (p, q) => { const out = Array(p.length + q.length - 1).fill(0); p.forEach((a, i) => q.forEach((b, j) => { out[i + j] += a * b; })); return out; };

/** The whole filter as one ratio of polynomials in the delay, from its poles. */
export function wholeFilter({ sample_rate, cutoff, order, highpass }) {
  const k = Math.tan((Math.PI * cutoff) / sample_rate), sign = highpass ? -1 : 1;
  let re = [1], im = [0], top = [1], gr = 1, gi = 0;
  for (let j = 0; j < order; j++) {
    // the pole on the circle of radius k, moved by z = (1 + s) / (1 - s)
    const at = Math.PI * (0.5 + (2 * j + 1) / (2 * order)), sr = k * Math.cos(at), si = k * Math.sin(at), size = (1 - sr) ** 2 + si ** 2;
    const zr = ((1 + sr) * (1 - sr) - si * si) / size, zi = (2 * si) / size;
    // what the pole p gives the gain: -p / (1 - p) for a low-pass, 1 / (1 - p) for a high-pass
    const hr = (highpass ? 1 - sr : sr * sr + si * si - sr) / size, hi = (highpass ? si : -si) / size;
    [gr, gi] = [gr * hr - gi * hi, gr * hi + gi * hr];
    const nr = [...re, 0], ni = [...im, 0];
    for (let i = 0; i < re.length; i++) { nr[i + 1] -= zr * re[i] - zi * im[i]; ni[i + 1] -= zr * im[i] + zi * re[i]; }
    re = nr; im = ni; top = times(top, [1, sign]);
  }
  return { k, top: top.map((v) => v * gr), low: re };
}

/** The squared gain of one section at the angle a between samples. */
export function sectionPower(s, a) {
  const size = (c0, c1, c2) => (c0 + c1 * Math.cos(a) + c2 * Math.cos(2 * a)) ** 2 + (c1 * Math.sin(a) + c2 * Math.sin(2 * a)) ** 2;
  return size(s.b0, s.b1, s.b2) / size(1, s.a1, s.a2);
}

const polynomials = (sections) => sections.reduce(([t, l], s) => [times(t, [s.b0, s.b1, s.b2]), times(l, [1, s.a1, s.a2])], [[1], [1]]);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', first: 'number', value: 'number' } };

export const VALIDATORS = {
  'samples-to-filter': {
    title: 'samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 1024 && input.samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) && typeof input.highpass === 'boolean' ? null : 'samples must be 1 to 1024 numbers within ±1e6, and highpass a boolean'),
  },
  'cutoff-below-half-the-rate': {
    title: 'sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it',
    check: (input) => (Number.isFinite(input?.sample_rate) && input.sample_rate >= 1 && input.sample_rate <= 1e7 && Number.isFinite(input.cutoff) && input.cutoff >= 0.001 * input.sample_rate && input.cutoff <= 0.499 * input.sample_rate ? null : 'cutoff must lie from 0.001 to 0.499 of a sample_rate from 1 to 1e7'),
  },
  'one-to-eight-poles': {
    title: 'order is a whole number from 1 to 8',
    check: (input) => (Number.isInteger(input?.order) && input.order >= 1 && input.order <= 8 ? null : 'order must be a whole number from 1 to 8'),
  },
};

export const PROPERTIES = {
  'maximally-flat': {
    title: 'the squared gain is 1 / (1 + w^(2 order)) at every frequency tried, w measured from the cut-off',
    check(input, out) {
      if (!Array.isArray(out.sections) || out.sections.length !== Math.ceil(input.order / 2)) return `${out.sections?.length} sections for ${input.order} poles`;
      const k = Math.tan((Math.PI * input.cutoff) / input.sample_rate);
      for (let i = -12; i <= 12; i++) {
        const w = 2 ** (i / 2), ratio = input.highpass ? 1 / w : w, want = 1 / (1 + ratio ** (2 * input.order));
        const got = out.sections.reduce((p, s) => p * sectionPower(s, 2 * Math.atan(w * k)), 1);
        if (!near(got / want, 1, 1e-6)) return `at ${w} of the cut-off the squared gain is ${got}, not ${want}`;
      }
      return null;
    },
  },
  'poles-from-the-circle': {
    title: 'the sections multiply to the polynomials of the poles on the circle, the most damped first',
    check(input, out) {
      const { top, low } = wholeFilter(input), [t, l] = polynomials(out.sections ?? []);
      const size = low.reduce((s, v) => s + Math.abs(v), 0), head = top.reduce((s, v) => s + Math.abs(v), 0);
      const bad = low.findIndex((v, i) => !near(l[i], v, 1e-10 * size));
      if (bad >= 0) return `coefficient ${bad} of the poles is ${l[bad]}, not ${low[bad]}`;
      if (top.some((b, i) => !near(t[i], b, 1e-7 * head))) return `the zeros give ${t}, not ${top}`;
      const turn = input.highpass ? -1 : 1, lost = out.sections.findIndex((s, i) => { const want = (1 + turn * s.a1 + s.a2); return !near((s.b0 + turn * s.b1 + s.b2) / want, 1, 1e-9); });
      if (lost >= 0) return `section ${lost} does not pass the steady end of its band as it should`;
      const wide = out.sections.filter((s) => s.a2 !== 0).map((s) => s.a2);
      return wide.every((a, i) => i === 0 || a >= wide[i - 1]) ? null : 'a section that rings more stands before one that rings less';
    },
  },
  'signal-obeys-the-whole-filter': {
    title: 'the values satisfy the one equation of the whole filter, and first the equation of the first section',
    check(input, out) {
      const x = input.samples, S = out.steps, { top, low } = wholeFilter(input);
      if (!Array.isArray(S) || S.length !== x.length) return `${S?.length} steps for ${x.length} samples`;
      const holds = (y, b, a, tol, loud = Math.max(...y.map(Math.abs))) => y.findIndex((_, n) => {
        let left = 0, size = 0;
        a.forEach((c, i) => { if (n >= i) { left += c * y[n - i]; size += Math.abs(c * y[n - i]); } });
        b.forEach((c, i) => { if (n >= i) { left -= c * x[n - i]; size += Math.abs(c * x[n - i]); } });
        return !(Math.abs(left) <= tol * size + 1e-13 * loud);
      });
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n) return `step ${n} says it is ${S[n].n}`;
      }
      const s = out.sections?.[0] ?? {};
      const one = holds(S.map((u) => u.first), [s.b0, s.b1, s.b2], [1, s.a1, s.a2], 1e-9);
      if (one >= 0) return `sample ${one}: ${S[one].first} is not what the first section gives`;
      const all = holds(S.map((u) => u.value), top, low, 1e-9);
      return all < 0 ? null : `sample ${all}: ${S[all].value} does not satisfy the equation of the whole filter`;
    },
  },
};

export const ORACLES = {
  'poles-on-the-circle': {
    title: 'the poles multiplied into one filter of the whole order, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const u of Object.values(VALIDATORS)) if (u.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, { samples: x, order, highpass } = c.input, { k, top, low } = wholeFilter(c.input);
      if (e.order !== order || e.high !== Number(highpass) || `${e.samples}` !== `${x}` || !near(e.p / e.q, k, 1e-12 * k)) return 'expect states another filter or other samples';
      const y = [];
      x.forEach((_, n) => y.push(top.reduce((s, b, i) => s + b * (x[n - i] ?? 0), 0) - low.slice(1).reduce((s, a, i) => s + a * (y[n - 1 - i] ?? 0), 0)));
      return e.nums?.length === x.length && y.every((u, n) => near(u, e.nums[n] / e.dens[n], 1e-9)) ? null : `expects ${e.nums} over ${e.dens}, the poles give ${y}`;
    },
    matchesCase(c, out) {
      return out.steps.length === c.expect.nums.length && out.steps.every((s, n) => near(s.value, c.expect.nums[n] / c.expect.dens[n], 1e-9)) ? null : `values ${out.steps.map((s) => s.value)}, expected ${c.expect.nums} over ${c.expect.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((u, i) => (i ? u : u + 1)) } }; },
  },
};

export const ADAPTERS = {
  'section-values': {
    title: 'one sample per frame: the value after the first section and after the last',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, first: s.first, value: s.value };
      });
    },
  },
};
