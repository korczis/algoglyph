// The inverse-transform-sampling entries of the contract registries (ADR 0032): the independent judge of
// algorithms/inverse-transform-sampling/algorithm.rhai. It searches for nothing and inverts nothing: it goes the
// other way, from every value drawn to the mass on its left, and that must be the number it came from.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

/** The share of all the weight to the left of `x`: every bar gives the part of it that lies there. */
export function massUpTo({ edges, weights }, x) {
  let left = 0, all = 0;
  weights.forEach((w, i) => {
    all += w;
    left += w * Math.min(1, Math.max(0, (x - edges[i]) / (edges[i + 1] - edges[i])));
  });
  return left / all;
}

/** The bar a number belongs to: the first with more than its share before the end, and past a gap the one after it. */
export function barOf({ weights }, u) {
  const part = u * weights.reduce((s, w) => s + w, 0);
  let upto = 0;
  const i = weights.findIndex((w) => (upto += w) > part);
  return i < 0 ? weights.findLastIndex((w) => w > 0) : i;
}

/** By how much a mass may be off when its place is a rounded number. */
const slack = ({ edges }) => 1e-9 + edges.reduce((m, e) => Math.max(m, Math.abs(e)), 0) * 4e-16 / edges.slice(1).reduce((m, e, i) => Math.min(m, e - edges[i]), Infinity);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { inversion: { u: 'number', bar: 'integer', within: 'number', value: 'number' } };

const list = (v, least, most, ok) => Array.isArray(v) && v.length >= least && v.length <= most && v.every((x, i) => Number.isFinite(x) && ok(x, i));

export const VALIDATORS = {
  'edges-and-bar-weights': {
    title: 'edges holds 2 to 1025 numbers within ±1e6, each at least 0.001 above the one before, and weights one fewer from 0 to 1e9, not all 0',
    check: (input) => (list(input?.edges, 2, 1025, (e, i) => Math.abs(e) <= 1e6 && (i === 0 || e - input.edges[i - 1] >= 0.001))
      && list(input.weights, 1, 1024, (w) => w >= 0 && w <= 1e9) && input.weights.length === input.edges.length - 1 && input.weights.some((w) => w > 0)
      ? null : 'edges must be 2 to 1025 rising numbers within ±1e6, 0.001 apart or more, and weights one fewer from 0 to 1e9, not all 0'),
  },
  'numbers-to-invert': {
    title: 'uniforms holds at most 4096 numbers from 0 to just under 1',
    check: (input) => (list(input?.uniforms, 0, 4096, (u) => u >= 0 && u < 1) ? null : 'uniforms must be at most 4096 numbers from 0 to below 1'),
  },
};

export const PROPERTIES = {
  'mass-is-the-number': {
    title: 'the share of the mass to the left of every value is the number it was drawn from',
    check(input, out) {
      const S = out.steps, tol = slack(input);
      if (!Array.isArray(S) || S.length !== input.uniforms.length) return `${S?.length} steps for ${input.uniforms.length} numbers`;
      for (let k = 0; k < S.length; k++) {
        const bad = eventError(EVENTS, 'inversion', S[k], `step ${k}`);
        if (bad) return bad;
        const left = massUpTo(input, S[k].value);
        if (S[k].u !== input.uniforms[k] || !(Math.abs(left - S[k].u) <= tol)) return `step ${k}: ${left} of the mass lies left of ${S[k].value}, the number is ${input.uniforms[k]}`;
        const bar = barOf(input, S[k].u);
        if (S[k].bar !== bar) return `step ${k}: ${S[k].u} belongs to bar ${bar}, not to ${S[k].bar}`;
      }
      return null;
    },
  },
  'value-in-a-weighted-bar': {
    title: 'every value lies in the bar named, as far in it as said, and that bar has weight',
    check(input, out) {
      const { edges: e, weights: w } = input;
      const k = (out.steps ?? []).findIndex((s) => !(w[s.bar] > 0) || !(s.within >= 0 && s.within <= 1)
        || !(Math.abs(e[s.bar] + s.within * (e[s.bar + 1] - e[s.bar]) - s.value) <= 1e-9 * (1 + Math.abs(s.value))));
      return k < 0 ? null : `step ${k}: ${out.steps[k].value} is not ${out.steps[k].within} into bar ${out.steps[k].bar}, or that bar has no weight`;
    },
  },
  'sums-before-each-edge': {
    title: 'sums holds the weight to the left of every edge',
    check(input, out) {
      const n = input.edges.length, all = input.weights.reduce((s, w) => s + w, 0);
      if (out.sums?.length !== n) return `${out.sums?.length} sums for ${n} edges`;
      const i = input.edges.findIndex((e, j) => !(Math.abs(out.sums[j] / all - massUpTo(input, e)) <= 1e-9));
      return i < 0 ? null : `${out.sums[i]} is said to lie left of edge ${i}, it is ${all * massUpTo(input, input.edges[i])}`;
    },
  },
};

export const ORACLES = {
  'mass-up-to-the-value': {
    title: 'the way back, from every value to the mass on its left, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (`${e.edges}` !== `${i.edges}` || `${e.weights}` !== `${i.weights}` || `${e.picks?.map((k) => k / e.grid)}` !== `${i.uniforms}`) return 'expect states other bars or other numbers';
      const k = i.uniforms.findIndex((u, n) => !(Math.abs(massUpTo(i, e.nums?.[n] / e.dens?.[n]) - u) <= slack(i)));
      const g = i.uniforms.findIndex((u, n) => { const b = barOf(i, u), v = e.nums?.[n] / e.dens?.[n]; return !(v >= i.edges[b] && v <= i.edges[b + 1]); });
      if (g >= 0) return `value ${g}: ${e.nums?.[g]} over ${e.dens?.[g]} is not in the bar ${i.uniforms[g]} belongs to`;
      return k < 0 && e.nums.length === i.uniforms.length ? null : `value ${k}: ${e.nums?.[k]} over ${e.dens?.[k]} has not ${i.uniforms[k]} of the mass on its left`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.nums.length && out.steps.every((s, n) => Math.abs(s.value - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(s.value))) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, n) => (n === 1 ? v + c.expect.dens[1] : v)) } }; },
  },
};

export const ADAPTERS = {
  'inverted-numbers': {
    title: 'one number per frame: the number, its bar, how far in it, and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'inversion', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { u: s.u, bar: s.bar, within: s.within, value: s.value };
      });
    },
  },
};
