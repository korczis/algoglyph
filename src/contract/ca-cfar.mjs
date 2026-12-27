// The ca-cfar entries of the contract registries (ADR 0032): the independent judge of
// algorithms/ca-cfar/algorithm.rhai. It gathers the neighbours of every cell by their distance, and takes the
// factor from logarithms instead of a root. A hit is judged by the threshold the answer states.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** What every cell is held against: the mean of its neighbours, their count and the threshold. */
export function neighbourhood({ powers, guard, train, false_alarm }) {
  return powers.map((_, n) => {
    const near = powers.filter((_v, j) => Math.abs(j - n) > guard && Math.abs(j - n) <= guard + train);
    const noise = near.reduce((s, v) => s + v, 0) / near.length;
    return { noise, cells: near.length, threshold: near.length * noise * Math.expm1(-Math.log(false_alarm) / near.length) };
  });
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { cell: { n: 'integer', noise: 'number', cells: 'integer', threshold: 'number', hit: [true, false] } };

export const VALIDATORS = {
  'powers-in-cells': {
    title: 'powers holds 2 to 4096 numbers from 0 to 1e12',
    check: (input) => (Array.isArray(input?.powers) && input.powers.length >= 2 && input.powers.length <= 4096 && input.powers.every((v) => within(v, 0, 1e12)) ? null : 'powers must be 2 to 4096 numbers from 0 to 1e12'),
  },
  'guard-leaves-neighbours': {
    title: 'guard is a whole number from 0 to 64 and leaves every cell a neighbour, train a whole number from 1 to 32',
    check: (input) => (Number.isInteger(input?.guard) && within(input.guard, 0, 64) && Number.isInteger(input.train) && within(input.train, 1, 32) && !(Array.isArray(input.powers) && input.powers.length < 2 * input.guard + 2)
      ? null : 'guard must be a whole number from 0 to 64 with at least 2 · guard + 2 powers, train a whole number from 1 to 32'),
  },
  'rate-of-false-alarms': {
    title: 'false_alarm is from 1e-9 to 0.5',
    check: (input) => (within(input?.false_alarm, 1e-9, 0.5) ? null : 'false_alarm must be from 1e-9 to 0.5'),
  },
};

export const PROPERTIES = {
  'threshold-from-the-neighbours': {
    title: 'every threshold is the factor of the rate asked for times the mean of the cells beyond the guard',
    check(input, out) {
      const S = out.steps, want = neighbourhood(input);
      if (!Array.isArray(S) || S.length !== want.length) return `${S?.length} steps for ${want.length} powers`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'cell', S[n], `step ${n}`);
        if (bad) return bad;
        const w = want[n];
        if (S[n].n !== n || S[n].cells !== w.cells) return `step ${n} is cell ${S[n].n} with ${S[n].cells} neighbours, it has ${w.cells}`;
        if (!(Math.abs(S[n].noise - w.noise) <= 1e-9 * w.noise)) return `cell ${n}: a noise of ${S[n].noise}, the neighbours have ${w.noise}`;
        // the factor is a root less one, so it may be off by the last digits of one more than itself
        if (!(Math.abs(S[n].threshold - w.threshold) <= 1e-14 * (w.threshold + w.noise * w.cells))) return `cell ${n}: a threshold of ${S[n].threshold}, the rate asks for ${w.threshold}`;
      }
      return null;
    },
  },
  'hits-above-the-threshold': {
    title: 'the hits are exactly the cells whose power is above their threshold, in order',
    check(input, out) {
      const S = out.steps ?? [], bad = S.findIndex((s, n) => s.hit !== input.powers[n] > s.threshold);
      if (bad >= 0) return `cell ${bad}: ${input.powers[bad]} against ${S[bad].threshold} is said to be ${S[bad].hit ? 'a hit' : 'none'}`;
      const want = S.flatMap((s, n) => (s.hit ? [n] : []));
      return `${out.hits}` === `${want}` ? null : `the hits are ${want}, not ${out.hits}`;
    },
  },
};

export const ORACLES = {
  'neighbours-by-distance': {
    title: 'the neighbours gathered by their distance and the factor by logarithms, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, want = neighbourhood(i);
      if (Math.abs(e.rate_of?.[0] / e.rate_of?.[1] - i.false_alarm) > 1e-15) return 'expect states another rate';
      if (want.some((w) => Math.abs(e.factors?.[w.cells] * w.cells * w.noise - w.threshold) > 1e-9 * w.threshold)) return `factors ${e.factors} do not give the rate`;
      if (e.thresholds?.length !== want.length || want.some((w, n) => Math.abs(e.thresholds[n] - w.threshold) > 1e-9 * w.threshold)) return `expects thresholds ${e.thresholds}, the neighbours give ${want.map((w) => w.threshold)}`;
      const hits = i.powers.flatMap((v, n) => (v > e.thresholds[n] ? [n] : []));
      return `${e.hits}` === `${hits}` ? null : `expects hits ${e.hits}, the thresholds give ${hits}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.thresholds.length && out.steps.every((s, n) => Math.abs(s.threshold - e.thresholds[n]) <= 1e-9 * e.thresholds[n]) && `${out.hits}` === `${e.hits}`
        ? null : `thresholds ${out.steps.map((s) => s.threshold)} and hits ${out.hits}, expected ${e.thresholds} and ${e.hits}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, thresholds: c.expect.thresholds.map((v, i) => (i ? v : v + 1)) } }; },
  },
};

export const ADAPTERS = {
  'cells-against-noise': {
    title: 'one cell per frame: the noise around it, the threshold and whether it is a hit',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'cell', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, noise: s.noise, cells: s.cells, threshold: s.threshold, hit: s.hit };
      });
    },
  },
};
