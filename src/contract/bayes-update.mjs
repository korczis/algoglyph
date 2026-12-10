// The bayes-update entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bayes-update/algorithm.rhai, a numerical package. The grid posterior is judged against
// the closed form of the conjugate prior (Beta(a + events, b + misses)), which needs no grid, and
// against its own definition (a distribution, the mean of the grid). The tolerance is declared, not
// tuned per case. Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);

/** The grid's resolution error allowance on a posterior mean: two cells' worth (the package's own stated bound). */
export const meanTolerance = (cells) => 2 / cells;
/** How far the posterior's mass may stray from one (floating-point accumulation). */
export const MASS_TOLERANCE = 1e-9;

/** The posterior mean of Beta(a + events, b + (seen - events)): the conjugate closed form. */
export const closedFormMean = (a, b, events, seen) => (a + events) / (a + b + seen);

/** The closed-form mean after each prefix of the observations. */
export function prefixMeans(a, b, observations) {
  let events = 0;
  return observations.map((o, i) => { events += o === 1 ? 1 : 0; return closedFormMean(a, b, events, i + 1); });
}

export const VALIDATORS = {
  'beta-prior-and-grid': {
    title: 'a and b are integers 1..50 and cells an integer 3..1001',
    check(input) {
      if (!isInt(input?.a) || input.a < 1 || input.a > 50) return 'a must be an integer from 1 to 50';
      if (!isInt(input?.b) || input.b < 1 || input.b > 50) return 'b must be an integer from 1 to 50';
      if (!isInt(input?.cells) || input.cells < 3 || input.cells > 1001) return 'cells must be an integer from 3 to 1001';
      return null;
    },
  },
  'observations-are-bits': {
    title: 'observations is a list of at most 2000 zeros and ones',
    check(input) {
      const o = input?.observations;
      if (!Array.isArray(o)) return 'observations must be a list';
      if (o.length > 2000) return `observations has ${o.length} items, at most 2000`;
      return o.every((x) => x === 0 || x === 1) ? null : 'every observation is 0 or 1';
    },
  },
};

export const PROPERTIES = {
  'counts-match-observations': {
    title: 'events is the number of ones and seen the number of observations',
    check(input, out) {
      const e = input.observations.filter((x) => x === 1).length;
      if (out.events !== e) return `events = ${out.events}, the observations hold ${e} ones`;
      return out.seen === input.observations.length ? null : `seen = ${out.seen}, there are ${input.observations.length} observations`;
    },
  },
  'posterior-is-a-distribution': {
    title: 'the posterior has one weight per cell, none negative, summing to one',
    check(input, out) {
      const p = out.posterior;
      if (!Array.isArray(p) || p.length !== input.cells) return `posterior has ${p?.length} cells, expected ${input.cells}`;
      if (!p.every((w) => isNum(w) && w >= 0)) return 'a posterior weight is negative or not a number';
      const sum = p.reduce((s, w) => s + w, 0);
      return Math.abs(sum - 1) <= MASS_TOLERANCE ? null : `the posterior sums to ${sum}, not 1 (within ${MASS_TOLERANCE})`;
    },
  },
  'mean-is-the-grid-mean': {
    title: 'mean is the posterior-weighted mean of the grid rates i/(cells-1)',
    check(input, out) {
      const n = input.cells;
      const m = out.posterior.reduce((s, w, i) => s + (i / (n - 1)) * w, 0);
      return isNum(out.mean) && Math.abs(m - out.mean) <= 1e-9 ? null : `mean = ${out.mean}, the grid's weighted mean is ${m}`;
    },
  },
  'mean-matches-closed-form': {
    title: 'the posterior mean equals the conjugate closed form (a + events)/(a + b + seen) within two cells',
    check(input, out) {
      const want = closedFormMean(input.a, input.b, input.observations.filter((x) => x === 1).length, input.observations.length);
      const tol = meanTolerance(input.cells);
      return isNum(out.mean) && Math.abs(out.mean - want) <= tol ? null : `mean = ${out.mean}, the closed form is ${want} (tolerance ${tol})`;
    },
  },
  'mean-by-step-matches-closed-form': {
    title: 'the mean after every observation equals the closed form of that prefix, within two cells',
    check(input, out) {
      const steps = out.mean_by_step;
      if (!Array.isArray(steps) || steps.length !== input.observations.length) return `mean_by_step has ${steps?.length} entries for ${input.observations.length} observations`;
      const want = prefixMeans(input.a, input.b, input.observations);
      const tol = meanTolerance(input.cells);
      const at = steps.findIndex((m, i) => !isNum(m) || Math.abs(m - want[i]) > tol);
      return at < 0 ? null : `step ${at + 1}: mean ${steps[at]}, closed form ${want[at]} (tolerance ${tol})`;
    },
  },
};

export const ORACLES = {
  'bayes-conjugate-reference': {
    title: 'the Beta-Bernoulli conjugate closed form, per prefix, with declared tolerances, written apart from the grid',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const { a, b, cells, observations } = c?.input ?? {};
      if (VALIDATORS['beta-prior-and-grid'].check(c?.input) || VALIDATORS['observations-are-bits'].check(c?.input)) return 'the case input breaks a precondition';
      const want = closedFormMean(a, b, observations.filter((x) => x === 1).length, observations.length);
      if (!isNum(c.expect?.mean) || Math.abs(c.expect.mean - want) > 1e-12) return `expects mean ${c.expect?.mean}, the closed form is ${want}`;
      return c.expect.tolerance === meanTolerance(cells) ? null : `expects tolerance ${c.expect.tolerance}, the declared one is ${meanTolerance(cells)}`;
    },
    matchesCase(c, out) {
      if (!isNum(out.mean) || Math.abs(out.mean - c.expect.mean) > c.expect.tolerance) return `mean ${out.mean}, expected ${c.expect.mean} within ${c.expect.tolerance}`;
      return out.seen === c.input.observations.length ? null : `seen ${out.seen}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, mean: c.expect.mean + 0.25 } }; },
  },
};

export const ADAPTERS = {
  'posterior-mean-steps': {
    title: 'one posterior mean per observation, the trace the script emitted in mean_by_step',
    events: { step: { mean: 'number' } },
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((m, i) => {
        if (!isNum(m)) throw new Error(`trace step ${i + 1}: ${JSON.stringify(m)} is not a number`);
        return { step: i + 1, mean: m };
      });
    },
  },
};
