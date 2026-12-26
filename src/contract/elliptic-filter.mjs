// The elliptic-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/elliptic-filter/algorithm.rhai. It knows no sections and takes none of Landen's steps: the zeros and
// poles are values of Jacobi's function cd at complex places, summed from theta series, and are multiplied
// into one ratio of polynomials for the whole filter. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const near = (a, b, tol) => Math.abs(a - b) <= tol;
const mean = (a, b) => { for (let i = 0; i < 9; i++) [a, b] = [(a + b) / 2, Math.sqrt(a * b)]; return a; };
const over = ([a, b], [c, d]) => { const m = c * c + d * d; return [(a * c + b * d) / m, (b * c - a * d) / m]; };

/** cd at the place x - iy (a quarter period is π/2), times the root of the modulus, for the nome q. */
function cd(x, y, q) {
  let tr = 0, ti = 0, br = 1, bi = 0;
  for (let m = 0; m < 12; m++) {
    const a = 2 * q ** ((m + 0.5) ** 2), u = 2 * m + 1, b = m ? 2 * q ** (m * m) : 0;
    tr += a * Math.cos(u * x) * Math.cosh(u * y); ti += a * Math.sin(u * x) * Math.sinh(u * y);
    br += b * Math.cos(2 * m * x) * Math.cosh(2 * m * y); bi += b * Math.sin(2 * m * x) * Math.sinh(2 * m * y);
  }
  return over([tr, ti], [br, bi]);
}

/** Where the zeros and poles lie, the edge at one: the modulus, the poles (left half) and the zeros' places. */
export function places({ order, ripple, loss }) {
  const e = Math.sqrt(10 ** (ripple / 10) - 1), depth = e / Math.sqrt(10 ** (loss / 10) - 1);
  const slow = (Math.PI * mean(1, Math.sqrt((1 - depth) * (1 + depth)))) / mean(1, depth), q1 = Math.exp(-slow), q = Math.exp(-slow / order);
  const root = cd(0, 0, q)[0], root1 = Math.sqrt(depth);
  // how far off the real axis the wave of the depth reaches i / e: found by halving
  let lo = 0, hi = slow / 2;
  for (let i = 0; i < 60; i++) { const y = (lo + hi) / 2; if (cd(Math.PI / 2, y, q1)[1] / root1 < 1 / e) lo = y; else hi = y; }
  const y = (lo + hi) / 2 / order, poles = [], zeros = [];
  for (let i = 1; i <= order; i++) {
    const x = ((2 * i - 1) * Math.PI) / (2 * order), [re, im] = cd(x, y, q);
    // cd is the frequency, and the pole is i times it, taken to the left
    poles.push([-im / root, re / root]);
    if (2 * i - 1 !== order) zeros.push(1 / (root * cd(x, 0, q)[0]));
  }
  return { e, narrow: root * root, poles, zeros };
}

/** The whole filter as one ratio of polynomials in the delay. */
export function wholeFilter(input) {
  const { sample_rate, cutoff, order, highpass } = input, { e, narrow, poles, zeros } = places(input);
  const k = Math.tan((Math.PI * cutoff) / sample_rate), sign = highpass ? -1 : 1;
  let low = [[1, 0]], top = [[1, 0]], gain = [1, 0];
  const root = (p, [re, im]) => [...p, [0, 0]].map(([a, b], i) => { const [c, d] = i ? p[i - 1] : [0, 0]; return [a - re * c + im * d, b - re * d - im * c]; });
  // the place s of the analog plane, scaled by the edge (a high-pass takes its inverse), moved by (1 + s) / (1 - s)
  const put = ([re, im]) => { const f = highpass ? k / (re * re + im * im) : k, x = f * re, u = (highpass ? -f : f) * im; return over([1 + x, u], [1 - x, -u]); };
  for (const p of poles) { const at = put(p); low = root(low, at); gain = [gain[0] * (1 - sign * at[0]) + gain[1] * sign * at[1], gain[1] * (1 - sign * at[0]) - gain[0] * sign * at[1]]; }
  for (const w of zeros) { const at = put([0, w]); top = root(top, at); gain = over(gain, [1 - sign * at[0], -sign * at[1]]); }
  if (order % 2) { top = root(top, [-sign, 0]); gain = [gain[0] / 2, gain[1] / 2]; }
  const scale = gain[0] / (order % 2 ? 1 : Math.sqrt(1 + e * e));
  return { k, e, narrow, top: top.map(([v]) => v * scale), low: low.map(([v]) => v) };
}

/** The squared gain of one section at the angle a between samples. */
export function sectionPower(s, a) {
  const size = (c0, c1, c2) => (c0 + c1 * Math.cos(a) + c2 * Math.cos(2 * a)) ** 2 + (c1 * Math.sin(a) + c2 * Math.sin(2 * a)) ** 2;
  return size(s.b0, s.b1, s.b2) / size(1, s.a1, s.a2);
}

const times = (p, q) => { const out = Array(p.length + q.length - 1).fill(0); p.forEach((a, i) => q.forEach((b, j) => { out[i + j] += a * b; })); return out; };
const polynomials = (sections) => sections.reduce(([t, l], s) => [times(t, [s.b0, s.b1, s.b2]), times(l, [1, s.a1, s.a2])], [[1], [1]]);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', first: 'number', value: 'number' } };

export const VALIDATORS = {
  'samples-between-two-bounds': {
    title: 'samples holds 1 to 1024 numbers within ±1e6, and highpass is true or false',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 1024 && input.samples.every((v) => Number.isFinite(v) && Math.abs(v) <= 1e6) && typeof input.highpass === 'boolean' ? null : 'samples must be 1 to 1024 numbers within ±1e6, and highpass a boolean'),
  },
  'passband-edge-in-range': {
    title: 'sample_rate is from 1 to 1e7 and cutoff from 0.001 to 0.499 of it',
    check: (input) => (Number.isFinite(input?.sample_rate) && input.sample_rate >= 1 && input.sample_rate <= 1e7 && Number.isFinite(input.cutoff) && input.cutoff >= 0.001 * input.sample_rate && input.cutoff <= 0.499 * input.sample_rate ? null : 'cutoff must lie from 0.001 to 0.499 of a sample_rate from 1 to 1e7'),
  },
  'ripple-and-loss': {
    title: 'ripple is a number from 0.01 to 6 and loss one from 20 to 120',
    check: (input) => (Number.isFinite(input?.ripple) && input.ripple >= 0.01 && input.ripple <= 6 && Number.isFinite(input.loss) && input.loss >= 20 && input.loss <= 120 ? null : 'ripple must be a number from 0.01 to 6 and loss one from 20 to 120'),
  },
  'one-to-eight-elliptic-poles': {
    title: 'order is a whole number from 1 to 8',
    check: (input) => (Number.isInteger(input?.order) && input.order >= 1 && input.order <= 8 ? null : 'order must be a whole number from 1 to 8'),
  },
};

export const PROPERTIES = {
  'narrowest-gap': {
    title: 'the stop band begins where the order, the ripple and the loss let it, and no sooner',
    check(input, out) {
      const { k, narrow } = wholeFilter(input);
      if (!near(out.selectivity / narrow, 1, 1e-9)) return `selectivity ${out.selectivity}, the nome gives ${narrow}`;
      const stop = (input.sample_rate * Math.atan(input.highpass ? k * narrow : k / narrow)) / Math.PI;
      return near(out.stop, stop, 1e-9 * input.sample_rate) ? null : `the stop band begins at ${stop}, not ${out.stop}`;
    },
  },
  'zeros-and-poles-of-cd': {
    title: 'the sections multiply to the polynomials of the zeros and poles, the most damped first',
    check(input, out) {
      if (!Array.isArray(out.sections) || out.sections.length !== Math.ceil(input.order / 2)) return `${out.sections?.length} sections for ${input.order} poles`;
      const { top, low } = wholeFilter(input), [t, l] = polynomials(out.sections);
      const size = low.reduce((s, v) => s + Math.abs(v), 0), head = top.reduce((s, v) => s + Math.abs(v), 0);
      const bad = low.findIndex((v, i) => !near(l[i], v, 1e-9 * size));
      if (bad >= 0) return `coefficient ${bad} of the poles is ${l[bad]}, not ${low[bad]}`;
      if (top.some((b, i) => !near(t[i], b, 1e-7 * head))) return `the zeros give ${t}, not ${top}`;
      const wide = out.sections.filter((s) => s.a2 !== 0).map((s) => s.a2);
      return wide.every((a, i) => i === 0 || a >= wide[i - 1]) ? null : 'a section that rings more stands before one that rings less';
    },
  },
  'signal-obeys-the-elliptic-filter': {
    title: 'the values satisfy the one equation of the whole filter, and first the equation of the first section',
    check(input, out) {
      const x = input.samples, S = out.steps, { top, low } = wholeFilter(input);
      if (!Array.isArray(S) || S.length !== x.length) return `${S?.length} steps for ${x.length} samples`;
      const holds = (y, b, a, tol, loud = Math.max(...y.map(Math.abs), ...x.map(Math.abs))) => y.findIndex((_, n) => {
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
      const all = holds(S.map((u) => u.value), top, low, 1e-8);
      return all < 0 ? null : `sample ${all}: ${S[all].value} does not satisfy the equation of the whole filter`;
    },
  },
};

export const ORACLES = {
  'theta-series-poles': {
    title: 'zeros and poles summed from theta series and multiplied into one filter of the whole order, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const u of Object.values(VALIDATORS)) if (u.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, { samples: x, order, highpass } = c.input, { k, top, low } = wholeFilter(c.input), { poles } = places(c.input);
      // the pole on the axis, and the sine of a third of the way: the zero of R is u (2 - u)
      const lone = poles.find(([, im]) => Math.abs(im) < 1e-9)?.[0], third = e.u / e.v, zero = places(c.input).zeros[0] * places(c.input).narrow;
      if (e.order_of !== order || e.high !== Number(highpass) || `${e.samples}` !== `${x}` || !near(e.p / e.q, k, 1e-12 * k) || !near(-e.r / e.t, lone, 1e-10)
        || (order === 3 && !near(third * (2 - third) * zero * zero, 1, 1e-9))) return 'expect states another filter or other samples';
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
  'elliptic-sections': {
    title: 'one sample per frame: the value after the first section and after the last, both ripples spent',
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
