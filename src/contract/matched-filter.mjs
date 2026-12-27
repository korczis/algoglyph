// The matched-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/matched-filter/algorithm.rhai. No product of the pulse with the signal is added up: a score is a
// quarter of what the two added have more in energy than the two taken apart, and the strength is judged by what
// the pulse leaves of the signal. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const list = (v, lo, hi) => Array.isArray(v) && v.length >= lo && v.length <= hi && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);

/** The energy of a list. */
export const energyOf = (v) => v.reduce((s, x) => s + x * x, 0);

/** The score of every place by quarter squares, and `size`, the most it could be there. */
export function byQuarterSquares({ samples, pulse }) {
  const energy = energyOf(pulse);
  return Array.from({ length: samples.length - pulse.length + 1 }, (_, at) => {
    const here = samples.slice(at, at + pulse.length), own = energyOf(here);
    // the pulse as loud as the signal, or the small one is lost beside the large one
    const loud = Math.sqrt(own / energy) || 1;
    const both = here.reduce((s, x, i) => s + (x + loud * pulse[i]) ** 2 - (x - loud * pulse[i]) ** 2, 0);
    return { score: both / (4 * loud), size: Math.sqrt(own * energy) };
  });
}

/** The energy left of the signal at a place when the pulse is taken off at a strength. */
export const leftAt = ({ samples, pulse }, at, strength) => energyOf(pulse.map((p, i) => samples[at + i] - strength * p));

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { place: { at: 'integer', score: 'number', best: 'integer' } };

export const VALIDATORS = {
  'pulse-inside-signal': {
    title: 'pulse holds 1 to 64 numbers and samples as many or more, up to 1024, all within ±1e6',
    check: (input) => (list(input?.pulse, 1, 64) && list(input.samples, input.pulse.length, 1024) ? null : 'pulse must be 1 to 64 numbers and samples as many or more, up to 1024, all within ±1e6'),
  },
  'pulse-with-energy': {
    title: 'one sample of the pulse is at least 0.001 in size',
    check: (input) => (Array.isArray(input?.pulse) && input.pulse.some((p) => Math.abs(p) >= 0.001) ? null : 'one sample of the pulse must be at least 0.001 in size'),
  },
};

export const PROPERTIES = {
  'scores-by-quarter-squares': {
    title: 'the trace holds every place in turn with the score that quarter squares give',
    check(input, out) {
      const want = byQuarterSquares(input), S = out.steps;
      if (!Array.isArray(S) || S.length !== want.length) return `${S?.length} steps for ${want.length} places`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'place', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].at !== n) return `step ${n} is place ${S[n].at}`;
        if (!(Math.abs(S[n].score - want[n].score) <= 1e-13 * want[n].size)) return `place ${n} has the score ${S[n].score}, quarter squares give ${want[n].score}`;
      }
      return null;
    },
  },
  'largest-score-first-place': {
    title: 'the place found is the first whose score is largest in size, and so is the best so far at every step, in the scores the trace holds',
    check(input, out) {
      const want = byQuarterSquares(input), far = (n) => Math.abs(want[n].score);
      // two places alike may differ in the last digits, so a tie is as wide as the rounding
      const refused = (best, upto) => {
        if (!(Number.isInteger(best) && best >= 0 && best <= upto)) return true;
        for (let n = 0; n <= upto; n++) if (far(n) > far(best) + 1e-11 * (want[n].size + want[best].size)) return true;
        return false;
      };
      if (refused(out.at, want.length - 1)) return `place ${out.at} does not have the largest score`;
      for (let n = 0; n < (out.steps?.length ?? 0) && n < want.length; n++) if (refused(out.steps[n]?.best, n)) return `up to place ${n} the best is not ${out.steps[n]?.best}`;
      // among the scores the trace itself holds there is no rounding left, so the first of the largest is one place
      let first = 0;
      for (const [n, s] of (out.steps ?? []).entries()) {
        if (Math.abs(s.score) > Math.abs(out.steps[first].score)) first = n;
        if (s.best !== first) return `up to place ${n} the best is said to be ${s.best}, the scores say ${first}`;
      }
      if (out.steps?.length && out.at !== first) return `place ${out.at} is given, the scores say ${first}`;
      return null;
    },
  },
  'least-is-left': {
    title: 'the strength leaves less of the signal than a little more or less would, and left is what it leaves',
    check(input, out) {
      const { at, amplitude, energy, left } = out, E = energyOf(input.pulse);
      if (!(Math.abs(energy - E) <= 1e-12 * E)) return `the energy of the pulse is ${E}, not ${energy}`;
      const own = energyOf(input.samples.slice(at, at + input.pulse.length)), got = leftAt(input, at, amplitude);
      // the rest is a sum of squares of small differences, so its rounding goes with its own size
      if (!(Math.abs(left - got) <= 1e-12 * Math.sqrt(own * got) + 1e-24 * own)) return `${got} is left, not ${left}`;
      const nudge = (Math.sqrt(own / E) || 1) * 1e-3;
      const [more, less] = [leftAt(input, at, amplitude + nudge), leftAt(input, at, amplitude - nudge)];
      // both sides rise alike only at the lowest point
      if (!(more > got && less > got && Math.abs(more - less) <= 1e-9 * (own || E))) return `at a strength of ${amplitude} the rest is not the least`;
      return null;
    },
  },
};

export const ORACLES = {
  'pulse-taken-off': {
    title: 'every score by quarter squares and the strength by what is left, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, want = byQuarterSquares(c.input), E = energyOf(c.input.pulse);
      if (e.energy !== E) return `expects an energy of ${e.energy}, the pulse has ${E}`;
      if (e.scores?.length !== want.length || want.some((w, n) => !(Math.abs(e.scores[n] - w.score) <= 1e-9))) return `expects the scores ${e.scores}, quarter squares give ${want.map((w) => w.score)}`;
      const top = Math.max(...e.scores.map(Math.abs)), at = e.scores.findIndex((s) => Math.abs(s) === top);
      if (e.at !== at) return `expects place ${e.at}, the largest score is at ${at}`;
      const bests = e.scores.map((_, n) => e.scores.findIndex((s) => Math.abs(s) === Math.max(...e.scores.slice(0, n + 1).map(Math.abs))));
      if (`${e.bests}` !== `${bests}`) return `expects the best places ${e.bests}, the scores say ${bests}`;
      const strength = e.amplitude_of?.[0] / e.amplitude_of?.[1];
      if (!(Math.abs(strength * E - e.scores[at]) <= 1e-9)) return `expects a strength of ${strength}, not the score over the energy`;
      return Math.abs(e.left_of?.[0] / e.left_of?.[1] - leftAt(c.input, at, strength)) <= 1e-9 ? null : `expects ${e.left_of} to be left, not ${leftAt(c.input, at, strength)}`;
    },
    matchesCase(c, out) {
      const e = c.expect, near = (a, b) => Math.abs(a - b) <= 1e-9;
      if (out.at !== e.at) return `found at ${out.at}, expected ${e.at}`;
      if (!near(out.amplitude, e.amplitude_of[0] / e.amplitude_of[1]) || !near(out.left, e.left_of[0] / e.left_of[1]) || !near(out.energy, e.energy)) return `strength ${out.amplitude} with ${out.left} left, expected ${e.amplitude_of} and ${e.left_of}`;
      if (`${out.steps.map((s) => s.best)}` !== `${e.bests}`) return `best places ${out.steps.map((s) => s.best)}, expected ${e.bests}`;
      return out.steps.length === e.scores.length && out.steps.every((s, n) => near(s.score, e.scores[n])) ? null : `scores ${out.steps.map((s) => s.score)}, expected ${e.scores}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, scores: c.expect.scores.map((v, i) => (i ? v : v + 1)) } }; },
  },
};

export const ADAPTERS = {
  'pulse-along-signal': {
    title: 'one place per frame: where the pulse lies, its score there and the best place so far',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'place', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { at: s.at, score: s.score, best: s.best };
      });
    },
  },
};
