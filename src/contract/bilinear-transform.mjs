// The bilinear-transform entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bilinear-transform/algorithm.rhai. Nothing is multiplied out power by power: every coefficient of
// (1 - q)^k (1 + q)^(m - k) is counted by the binomial theorem, and the two filters are compared as they sound.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const list = (v, lo, hi, a, b) => Array.isArray(v) && v.length >= lo && v.length <= hi && v.every((x) => within(x, a, b));

/** n over k. */
const choose = (n, k) => { let v = k < 0 || k > n ? 0 : 1; for (let i = 0; i < k && v; i++) v = (v * (n - i)) / (i + 1); return v; };

/** What q^place has of (1 - q)^minus (1 + q)^plus. */
export function counted(minus, plus, place) {
  let sum = 0;
  for (let i = 0; i <= Math.min(minus, place); i++) sum += (i % 2 ? -1 : 1) * choose(minus, i) * choose(plus, place - i);
  return sum;
}

/** Both polynomials after every power, the highest first, and what the terms of each amount to without their signs. */
export function expanded({ above, below, pull }) {
  const m = below.length - 1;
  return Array.from({ length: m + 1 }, (_, done) => {
    const power = m - done, taken = [];
    for (let k = power; k <= m; k++) taken.push(k);
    const at = (p) => Array.from({ length: done + 1 }, (_, j) => taken.reduce((s, k) => s + (p[k] ?? 0) * pull ** (m - k) * counted(k - power, m - k, j), 0));
    const size = (p) => taken.reduce((s, k) => s + Math.abs(p[k] ?? 0) * pull ** (m - k), 0) * 2 ** done;
    return { power, top: at(above), low: at(below), topSize: size(above), lowSize: size(below) };
  });
}

/** A polynomial at e^(-i w): real and imaginary part. */
const atAngle = (p, w) => p.reduce(([a, b], v, k) => [a + v * Math.cos(k * w), b - v * Math.sin(k * w)], [0, 0]);
/** A polynomial at i w, each power over the largest so that nothing runs over. */
const onAxis = (p, m, w) => Array.from({ length: m + 1 }, (_, k) => (p[k] ?? 0) * (w > 1 ? w ** (k - m) : w ** k)).reduce(([a, b], v, k) => [[a + v, b], [a, b + v], [a - v, b], [a, b - v]][k % 4], [0, 0]);
const sizeOf = (p) => p.reduce((s, v) => s + Math.abs(v), 0);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { coefficient: { power: 'integer', place: 'integer', top: 'number', low: 'number' } };

export const VALIDATORS = {
  'analog-fraction': {
    title: 'below holds 2 to 9 numbers from 0 to 1e6 with the last at least 1e-6, and above 1 to as many within ±1e6',
    check: (input) => (list(input?.below, 2, 9, 0, 1e6) && input.below.at(-1) >= 1e-6 && list(input.above, 1, input.below.length, -1e6, 1e6) ? null : 'below must be 2 to 9 numbers from 0 to 1e6 with the last at least 1e-6, and above 1 to as many within ±1e6'),
  },
  'pull-of-the-match': {
    title: 'pull is from 0.001 to 1000',
    check: (input) => (within(input?.pull, 0.001, 1000) ? null : 'pull must be from 0.001 to 1000'),
  },
};

export const PROPERTIES = {
  'coefficients-counted-out': {
    title: 'both polynomials are what the binomial theorem gives, over the first coefficient of low',
    check(input, out) {
      const last = expanded(input).at(-1), m = input.below.length;
      if (!list(out.top, m, m, -Infinity, Infinity) || !list(out.low, m, m, -Infinity, Infinity)) return `${out.top?.length} and ${out.low?.length} coefficients for a degree of ${m - 1}`;
      for (let i = 0; i < m; i++) for (const [k, size] of [['low', last.lowSize], ['top', last.topSize]]) {
        const want = last[k][i] / last.low[0];
        if (!(Math.abs(out[k][i] - want) <= (1e-15 * m * size) / last.low[0])) return `${k} ${i} is ${out[k][i]}, the binomial theorem gives ${want}`;
      }
      return null;
    },
  },
  'sounds-like-the-analog-one': {
    title: 'at every frequency tried the digital filter does what the analog one does at the frequency that belongs to it',
    check(input, out) {
      const m = input.below.length - 1;
      for (let i = 0; i < 24; i++) {
        const w = (Math.PI * (i + 0.5)) / 24, s = Math.tan(w / 2) / input.pull;
        const [t, l, a, b] = [atAngle(out.top, w), atAngle(out.low, w), onAxis(input.above, m, s), onAxis(input.below, m, s)];
        const by = Math.hypot(t[0] * b[0] - t[1] * b[1] - l[0] * a[0] + l[1] * a[1], t[0] * b[1] + t[1] * b[0] - l[0] * a[1] - l[1] * a[0]);
        if (!(by <= 1e-10 * (sizeOf(out.top) * Math.max(...input.below) + sizeOf(out.low) * sizeOf(input.above)) * (m + 1))) return `at ${w / (2 * Math.PI)} of the rate it is not the analog filter at ${s}`;
      }
      return null;
    },
  },
  'powers-taken-in-turn': {
    title: 'the trace holds both polynomials after every power, the highest first, one place at a time',
    check(input, out) {
      const want = expanded(input).flatMap((r) => r.top.map((top, place) => ({ power: r.power, place, top, low: r.low[place], r }))), S = out.steps, m = input.below.length;
      if (!Array.isArray(S) || S.length !== want.length) return `${S?.length} steps for ${want.length} coefficients`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'coefficient', S[n], `step ${n}`), w = want[n];
        if (bad) return bad;
        if (S[n].power !== w.power || S[n].place !== w.place) return `step ${n} is place ${S[n].place} of power ${S[n].power}, not ${w.place} of ${w.power}`;
        if (!(Math.abs(S[n].top - w.top) <= 1e-15 * m * w.r.topSize) || !(Math.abs(S[n].low - w.low) <= 1e-15 * m * w.r.lowSize)) return `step ${n}: ${S[n].top} over ${S[n].low}, the binomial theorem gives ${w.top} over ${w.low}`;
      }
      return null;
    },
  },
};

export const ORACLES = {
  'binomials-counted': {
    title: 'every coefficient by the binomial theorem and both filters compared at their frequencies, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, m = i.below.length;
      if (`${e.below_of}` !== `${i.below}` || `${e.above_of}` !== `${Array.from({ length: m }, (_, k) => i.above[k] ?? 0)}` || !(Math.abs(e.pull_of?.[0] / e.pull_of?.[1] - i.pull) <= 1e-12)) return 'expect states another filter';
      const last = expanded(i).at(-1), same = (nums, dens, want) => nums?.length === m && want.every((v, k) => Math.abs(nums[k] / dens[k] - v / last.low[0]) <= 1e-9);
      return same(e.top, e.top_dens, last.top) && same(e.low, e.low_dens, last.low) ? null : `expects ${e.top} over ${e.top_dens} and ${e.low} over ${e.low_dens}, the binomial theorem gives ${last.top} and ${last.low} over ${last.low[0]}`;
    },
    matchesCase(c, out) {
      const e = c.expect, same = (got, nums, dens) => got.length === nums.length && got.every((v, k) => Math.abs(v - nums[k] / dens[k]) <= 1e-9);
      return same(out.top, e.top, e.top_dens) && same(out.low, e.low, e.low_dens) ? null : `coefficients ${out.top} and ${out.low}, expected ${e.top} over ${e.top_dens} and ${e.low} over ${e.low_dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, top: c.expect.top.map((v, i) => (i ? v : v + c.expect.top_dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'transformed-coefficients': {
    title: 'one coefficient per frame: the power taken last, the place, and what both polynomials have there',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'coefficient', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { power: s.power, place: s.place, top: s.top, low: s.low };
      });
    },
  },
};
