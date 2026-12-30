// The importance-sampling entries of the contract registries (ADR 0032): the independent judge of
// algorithms/importance-sampling/algorithm.rhai. It walks along no sums: the line from 0 to 1 is cut into one
// piece for every entry, the numbers on each piece are counted, and every figure is an average over the entries
// by these counts. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const plus = (list) => list.reduce((s, v) => s + v, 0);
const weightsOk = (list, n) => Array.isArray(list) && list.length === n && list.every((v) => Number.isFinite(v) && v >= 0 && v <= 1e9) && list.some((v) => v > 0);

/** What an entry counts for: its share of the target over its share of the proposal. */
export const weighed = ({ target, proposal }) => target.map((p, j) => (proposal[j] > 0 ? ((p / proposal[j]) * plus(proposal)) / plus(target) : 0));

/** The average sought itself. */
export const sought = ({ values, target }) => plus(values.map((h, j) => h * target[j])) / plus(target);

/** The figures that so many draws of each entry give. */
export function figures(input, times) {
  const w = weighed(input), n = plus(times), over = (f) => plus(times.map((t, j) => (t ? t * f(j) : 0)));
  const both = over((j) => w[j] * input.values[j]), sum = over((j) => w[j]), squares = over((j) => w[j] ** 2), estimate = both / n;
  const spread = over((j) => (w[j] * input.values[j] - estimate) ** 2);
  return { estimate, normalised: sum > 0 ? both / sum : 0, effective: squares > 0 ? sum ** 2 / squares : 0, error: n > 1 ? Math.sqrt(spread / (n - 1) / n) : 0 };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { draw: { entry: 'integer', value: 'number', weight: 'number', estimate: 'number' } };

export const VALIDATORS = {
  'values-target-proposal': {
    title: 'values holds 1 to 1024 numbers within ±1e6; target and proposal as many from 0 to 1e9, not all 0, the proposal above 0 wherever the target is',
    check(input) {
      const v = input?.values, n = v?.length;
      return Array.isArray(v) && n >= 1 && n <= 1024 && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6) && weightsOk(input.target, n) && weightsOk(input.proposal, n) && input.target.every((p, j) => p === 0 || input.proposal[j] > 0)
        ? null : 'values must be 1 to 1024 numbers within ±1e6, target and proposal as many from 0 to 1e9, not all 0, and the proposal above 0 wherever the target is';
    },
  },
  'a-number-for-each-draw': {
    title: 'uniforms holds 1 to 4096 numbers from 0 to just under 1',
    check: (input) => (Array.isArray(input?.uniforms) && input.uniforms.length >= 1 && input.uniforms.length <= 4096 && input.uniforms.every((u) => Number.isFinite(u) && u >= 0 && u < 1) ? null : 'uniforms must be 1 to 4096 numbers from 0 to below 1'),
  },
};

const closeTo = (a, b, size) => Math.abs(a - b) <= 1e-9 * size;

export const PROPERTIES = {
  'drawn-by-the-proposal': {
    title: 'every number draws the entry on whose piece of the line it lies',
    check(input, out) {
      const S = out.steps, q = input.proposal, whole = plus(q);
      if (!Array.isArray(S) || S.length !== input.uniforms.length) return `${S?.length} draws for ${input.uniforms.length} numbers`;
      const ends = [];
      q.reduce((s, v) => (ends.push(s + v), s + v), 0);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'draw', S[n], `step ${n}`), j = S[n].entry, spot = input.uniforms[n] * whole;
        if (bad) return bad;
        if (!(q[j] > 0) || spot < (ends[j - 1] ?? 0) || (spot >= ends[j] && q.some((v, k) => k > j && v > 0))) return `draw ${n}: ${input.uniforms[n]} does not lie on the piece of entry ${j}`;
      }
      return null;
    },
  },
  'weighed-by-the-ratio': {
    title: 'every draw has the value of its entry and counts with its chance in the target over that in the proposal',
    check(input, out) {
      const w = weighed(input), n = (out.steps ?? []).findIndex((s) => s.value !== input.values[s.entry] || !closeTo(s.weight, w[s.entry], Math.max(w[s.entry], 1e-300)));
      return n < 0 ? null : `draw ${n}: ${JSON.stringify(out.steps[n])}, its entry has the value ${input.values[out.steps[n].entry]} and the weight ${w[out.steps[n].entry]}`;
    },
  },
  'figures-of-the-draws': {
    title: 'the estimate, all along and at the end, the normalised one, the effective number and the error are those of the draws',
    check(input, out) {
      const times = input.values.map(() => 0), w = weighed(input), S = out.steps ?? [];
      let size = 0;
      for (let n = 0, sum = 0; n < S.length; n++) {
        const j = S[n].entry;
        times[j]++;
        sum += w[j] * input.values[j];
        size = Math.max(size, Math.abs(w[j] * input.values[j]));
        if (!closeTo(S[n].estimate, sum / (n + 1), size)) return `after draw ${n} the estimate is ${S[n].estimate}, the draws give ${sum / (n + 1)}`;
      }
      const want = figures(input, times), top = Math.max(...input.values.map(Math.abs));
      for (const [k, tol] of [['estimate', size], ['normalised', top], ['effective', S.length], ['error', size]]) if (!closeTo(out[k], want[k], tol)) return `${k} is ${out[k]}, the draws give ${want[k]}`;
      return null;
    },
  },
};

export const ORACLES = {
  'averages-by-the-counts': {
    title: 'the numbers counted on each entry’s piece of the line and averaged over the entries, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input;
      if (['values', 'target', 'proposal'].some((k) => `${e[k]}` !== `${i[k]}`) || e.thousandths?.length !== i.uniforms.length || e.thousandths.some((t, n) => Math.abs(t / 1000 - i.uniforms[n]) > 1e-12)) return 'expect states other values, weights or numbers';
      const want = figures(i, i.values.map((_, j) => e.entries?.filter((x) => x === j).length ?? 0));
      const bad = ['estimate', 'normalised', 'effective'].find((k) => !(Math.abs(e[`${k}_of`]?.[0] / e[`${k}_of`]?.[1] - want[k]) <= 1e-9 * (1 + Math.abs(want[k]))));
      return bad ? `expects ${bad} ${e[`${bad}_of`]}, the counts give ${want[bad]}` : PROPERTIES['drawn-by-the-proposal'].check(i, { steps: e.entries.map((entry) => ({ entry, value: 0, weight: 0, estimate: 0 })) });
    },
    matchesCase(c, out) {
      const e = c.expect, off = ['estimate', 'normalised', 'effective'].find((k) => !(Math.abs(out[k] - e[`${k}_of`][0] / e[`${k}_of`][1]) <= 1e-9 * (1 + Math.abs(out[k]))));
      if (off) return `${off} is ${out[off]}, expected ${e[`${off}_of`][0]} over ${e[`${off}_of`][1]}`;
      return `${out.steps.map((s) => s.entry)}` === `${e.entries}` ? null : `drew ${out.steps.map((s) => s.entry)}, expected ${e.entries}`;
    },
    contradict(c) { const [n, d] = c.expect.estimate_of; return { ...c, expect: { ...c.expect, estimate_of: [n + d, d] } }; },
  },
};

export const ADAPTERS = {
  'weighed-draws': {
    title: 'one draw per frame: its entry, the value, the weight it counts with and the estimate so far',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'draw', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { entry: s.entry, value: s.value, weight: s.weight, estimate: s.estimate };
      });
    },
  },
};
