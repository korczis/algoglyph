// The flanger-chorus entries of the contract registries (ADR 0032): the independent judge of
// algorithms/flanger-chorus/algorithm.rhai. It feeds nothing back: the whole sound is moved by the changing
// delay, moved again and weakened, and so on, and the copy is the sum of these rounds.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;
const loudest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

/** The delay at sample n, written as the distance from the nearest start of a period. */
export function lateAt({ delay, sweep, period }, n) {
  return delay + (2 * sweep * Math.abs(n - period * Math.round(n / period))) / period;
}

/** The copy as a sum of rounds: moved once, moved twice and weakened once, and so on. */
export function copied(input) {
  const { samples, feedback } = input, late = samples.map((_, n) => lateAt(input, n));
  const moved = (u) => u.map((_, n) => {
    const whole = Math.floor(late[n]), part = late[n] - whole;
    return (1 - part) * (u[n - whole] ?? 0) + part * (u[n - whole - 1] ?? 0);
  });
  const sum = samples.map(() => 0);
  // a round moves nothing by less than the whole part of the shortest delay: the nearer neighbour counts too
  const least = Math.floor(input.delay);
  let round = samples;
  for (let r = 0, w = 1; r * least <= samples.length && Math.abs(w) > 1e-17; r++, w *= feedback) {
    round = moved(round);
    round.forEach((v, n) => { sum[n] += w * v; });
  }
  return sum;
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', late: 'number', copy: 'number', fed: 'number', value: 'number' } };

export const VALIDATORS = {
  'sound-to-flange': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'delay-that-sweeps': {
    title: 'delay is from 1 to 1024, sweep from 0 to 1024 and period a whole number from 2 to 1000000',
    check: (input) => (within(input?.delay, 1, 1024) && within(input.sweep, 0, 1024) && Number.isInteger(input.period) && within(input.period, 2, 1e6) ? null : 'delay must be from 1 to 1024, sweep from 0 to 1024 and period a whole number from 2 to 1000000'),
  },
  'mix-and-feedback-of-the-copy': {
    title: 'mix is from -1 to 1 and feedback from -0.95 to 0.95',
    check: (input) => (within(input?.mix, -1, 1) && within(input.feedback, -0.95, 0.95) ? null : 'mix must be from -1 to 1 and feedback from -0.95 to 0.95'),
  },
};

export const PROPERTIES = {
  'sound-plus-moving-copy': {
    title: 'every value is the sample and the mix of the copy, which is the sum of all rounds through the moving delay',
    check(input, out) {
      const S = out.steps, tol = (1e-8 * loudest(input.samples)) / (1 - Math.abs(input.feedback));
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = copied(input);
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const x = input.samples[n], value = x + input.mix * want[n];
        if (S[n].n !== n || !(Math.abs(S[n].value - value) <= tol)) return `sample ${n}: ${S[n].value}, the sound and its copy make ${value}`;
        if (!(Math.abs(S[n].copy - want[n]) <= tol) || !(Math.abs(S[n].fed - x - input.feedback * want[n]) <= tol)) return `sample ${n}: the copy is ${S[n].copy} and ${S[n].fed} is fed in, the rounds give ${want[n]} and ${x + input.feedback * want[n]}`;
      }
      return null;
    },
  },
  'delay-on-the-triangle': {
    title: 'the delay follows the triangle, and longest is the longest delay met',
    check(input, out) {
      const S = out.steps ?? [];
      for (let n = 0; n < S.length; n++) if (!(Math.abs(S[n].late - lateAt(input, n)) <= 1e-9 * (1 + S[n].late))) return `sample ${n}: the delay is ${S[n].late}, the triangle has ${lateAt(input, n)}`;
      const top = loudest(S.map((s) => s.late));
      return out.longest === top ? null : `longest is ${out.longest}, the longest delay met is ${top}`;
    },
  },
};

export const ORACLES = {
  'rounds-of-the-moving-delay': {
    title: 'the whole sound moved round after round and added up, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (pair, v) => Math.abs(pair?.[0] / pair?.[1] - v) <= 1e-12;
      if (e.period !== i.period || `${e.samples}` !== `${i.samples}` || !is(e.delay_of, i.delay) || !is(e.sweep_of, i.sweep) || !is(e.mix_of, i.mix) || !is(e.back_of, i.feedback)) return 'expect states another flanger or other samples';
      const copy = copied(i), want = i.samples.map((x, n) => x + i.mix * copy[n]);
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the rounds add up to ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.nums.length && out.steps.every((s, n) => Math.abs(s.value - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(s.value))) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'flanged-samples': {
    title: 'one sample per frame: the delay, the copy, what is fed in and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, late: s.late, copy: s.copy, fed: s.fed, value: s.value };
      });
    },
  },
};
