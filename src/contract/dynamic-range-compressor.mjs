// The dynamic-range-compressor entries of the contract registries (ADR 0032): the independent judge of
// algorithms/dynamic-range-compressor/algorithm.rhai. It keeps no running state: the reduction at a sample is
// the sum of all that was asked for since the start, each part weighted by the shares kept after it.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const near = (a, b, tol) => Math.abs(a - b) <= tol;

/** The level in decibels; silence stands at -200. */
export const levelOf = (x) => (Math.abs(x) < 1e-10 ? -200 : (20 * Math.log(Math.abs(x))) / Math.LN10);
/** What the curve asks for: the way from the level down to the line of slope 1 / ratio through the threshold. */
export const askedOf = (level, { threshold, ratio }) => Math.max(0, level - (threshold + (level - threshold) / ratio));

/** Every reduction in force, as a weighted sum over the past. */
export function reductions(input) {
  const asked = input.samples.map((x) => askedOf(levelOf(x), input)), kept = [], held = [];
  for (let n = 0; n < asked.length; n++) {
    kept.push((n ? held[n - 1] : 0) < asked[n] ? input.attack : input.release);
    let sum = 0;
    for (let k = n, weight = 1; k >= 0 && weight > 1e-18; weight *= kept[k], k--) sum += weight * (1 - kept[k]) * asked[k];
    held.push(sum);
  }
  return { asked, held };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', level: 'number', asked: 'number', held: 'number', value: 'number' } };

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

export const VALIDATORS = {
  'samples-of-a-sound': {
    title: 'samples holds 1 to 4096 numbers within ±1000',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1000, 1000)) ? null : 'samples must be 1 to 4096 numbers within ±1000'),
  },
  'curve-and-shares': {
    title: 'threshold is from -80 to 20, ratio from 1 to 100, attack and release from 0 to 0.99999',
    check: (input) => (within(input?.threshold, -80, 20) && within(input.ratio, 1, 100) && within(input.attack, 0, 0.99999) && within(input.release, 0, 0.99999) ? null : 'threshold must be from -80 to 20, ratio from 1 to 100, attack and release from 0 to 0.99999'),
  },
};

export const PROPERTIES = {
  'reduction-from-the-past': {
    title: 'the reduction in force is the weighted sum of all that was asked for before',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = reductions(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || !near(S[n].level, levelOf(input.samples[n]), 1e-8) || !near(S[n].asked, want.asked[n], 1e-8)) return `step ${n}: level ${S[n].level} asks for ${S[n].asked}; sample ${n} has ${levelOf(input.samples[n])} and asks for ${want.asked[n]}`;
        if (!near(S[n].held, want.held[n], 1e-7)) return `sample ${n}: ${S[n].held} dB in force, the past adds up to ${want.held[n]}`;
      }
      return null;
    },
  },
  'gain-of-the-reduction': {
    title: 'every value is its sample, turned down by the reduction in force',
    check(input, out) {
      const n = input.samples.findIndex((x, i) => { const s = out.steps?.[i]; return !near(s?.value, x * Math.exp((-s?.held * Math.LN10) / 20), 1e-9 * (Math.abs(x) + 1e-12)); });
      return n < 0 ? null : `sample ${n}: ${input.samples[n]} turned down by ${out.steps?.[n]?.held} dB is not ${out.steps?.[n]?.value}`;
    },
  },
};

export const ORACLES = {
  'sum-over-the-past': {
    title: 'every reduction as a weighted sum of what the curve asked for, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (f, v) => near(f?.[0] / f?.[1], v, 1e-12);
      if (e.threshold !== i.threshold || !is(e.ratio_of, i.ratio) || !is(e.attack_of, i.attack) || !is(e.release_of, i.release) || e.levels?.length !== i.samples.length || !i.samples.every((x, n) => near(levelOf(x), e.levels[n], 1e-9))) return 'expect states another curve, other shares or other levels';
      const want = reductions(i).held;
      return e.nums?.length === want.length && want.every((v, n) => near(e.nums[n] / e.dens[n], v, 1e-8)) ? null : `expects ${e.nums} over ${e.dens}, the past gives ${want}`;
    },
    matchesCase(c, out) {
      return out.steps.length === c.expect.nums.length && out.steps.every((s, n) => near(s.held, c.expect.nums[n] / c.expect.dens[n], 1e-8)) ? null : `reductions ${out.steps.map((s) => s.held)}, expected ${c.expect.nums} over ${c.expect.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'reduction-samples': {
    title: 'one sample per frame: its level, the reduction asked for, the one in force and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, level: s.level, asked: s.asked, held: s.held, value: s.value };
      });
    },
  },
};
