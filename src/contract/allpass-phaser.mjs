// The allpass-phaser entries of the contract registries (ADR 0032): the independent judge of
// algorithms/allpass-phaser/algorithm.rhai. It never walks the chain sample by sample: the whole sound passes
// one stage after another, and what a stage holds is written out as a sum over all that came in.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const loudest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/** The gain at sample n, written as the distance from the nearest start of a period. */
export function gainAt({ low, high, period }, n) {
  return low + (2 * (high - low) * Math.abs(n - period * Math.round(n / period))) / period;
}

/** The sound after all stages, and what every stage holds at the end. */
export function chained(input) {
  const gain = input.samples.map((_, n) => gainAt(input, n)), kept = [];
  let v = input.samples;
  for (let s = 0; s < input.stages; s++) {
    const came = v;
    // what a stage holds after sample n: every sample so far, each weakened by the gains since
    const holds = (n) => {
      let sum = 0;
      for (let k = n, w = 1; k >= 0 && Math.abs(w) > 1e-18; k--) { sum += w * came[k]; w *= gain[k]; }
      return sum;
    };
    const held = came.map((_, n) => holds(n));
    v = came.map((_, n) => (n ? held[n - 1] : 0) - gain[n] * held[n]);
    kept.push(held[held.length - 1]);
  }
  return { chain: v, kept };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', gain: 'number', chain: 'number', value: 'number' } };

export const VALIDATORS = {
  'sound-to-phase': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'stages-and-mix-of-the-chain': {
    title: 'stages is a whole number from 1 to 12 and mix from -1 to 1',
    check: (input) => (Number.isInteger(input?.stages) && within(input.stages, 1, 12) && within(input.mix, -1, 1) ? null : 'stages must be a whole number from 1 to 12 and mix from -1 to 1'),
  },
  'gain-that-sweeps': {
    title: 'low and high are from -0.95 to 0.95, low not above high, and period a whole number from 2 to 1000000',
    check: (input) => (within(input?.low, -0.95, 0.95) && within(input.high, input.low, 0.95) && Number.isInteger(input.period) && within(input.period, 2, 1e6) ? null : 'low and high must be from -0.95 to 0.95, low not above high, and period a whole number from 2 to 1000000'),
  },
};

/** How much larger than the sound anything in the chain may get, for the tolerance. */
const room = (input) => (1e-11 * loudest(input.samples)) / (1 - Math.max(Math.abs(input.low), Math.abs(input.high)));

export const PROPERTIES = {
  'sound-plus-turned-copy': {
    title: 'every value is the sample and the mix of what the chain makes of the sound, stage after stage',
    check(input, out) {
      const S = out.steps, tol = room(input);
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const { chain } = chained(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const value = input.samples[n] + input.mix * chain[n];
        if (S[n].n !== n || !(Math.abs(S[n].value - value) <= tol)) return `sample ${n}: ${S[n].value}, the sound and the chain make ${value}`;
        if (!(Math.abs(S[n].chain - chain[n]) <= tol)) return `sample ${n}: ${S[n].chain} is said to leave the chain, stage after stage gives ${chain[n]}`;
      }
      return null;
    },
  },
  'gain-on-the-triangle': {
    title: 'the gain follows the triangle from low to high and back',
    check(input, out) {
      const n = (out.steps ?? []).findIndex((s, k) => !(Math.abs(s.gain - gainAt(input, k)) <= 1e-9));
      return n < 0 ? null : `sample ${n}: the gain is ${out.steps[n].gain}, the triangle has ${gainAt(input, n)}`;
    },
  },
  'kept-in-every-stage': {
    title: 'kept is what every stage holds after the last sample',
    check(input, out) {
      const { kept } = chained(input);
      return out.kept?.length === kept.length && kept.every((v, s) => Number.isFinite(out.kept[s]) && Math.abs(out.kept[s] - v) <= room(input)) ? null : `kept is ${out.kept}, the stages hold ${kept}`;
    },
  },
};

export const ORACLES = {
  'stage-after-stage': {
    title: 'the whole sound through one stage after another, each written as a sum, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (pair, v) => Math.abs(pair?.[0] / pair?.[1] - v) <= 1e-12;
      if (e.stages !== i.stages || e.period !== i.period || `${e.samples}` !== `${i.samples}` || !is(e.low_of, i.low) || !is(e.high_of, i.high) || !is(e.mix_of, i.mix)) return 'expect states another phaser or other samples';
      const { chain } = chained(i), want = i.samples.map((x, n) => x + i.mix * chain[n]);
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, stage after stage gives ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.nums.length && out.steps.every((s, n) => Math.abs(s.value - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(s.value))) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'phased-samples': {
    title: 'one sample per frame: the gain, what leaves the chain and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, gain: s.gain, chain: s.chain, value: s.value };
      });
    },
  },
};
