// The comb-filter entries of the contract registries (ADR 0032): the independent judge of
// algorithms/comb-filter/algorithm.rhai. It keeps no line and feeds nothing back: the answer to one click is
// known in closed form, and every value is the sum of the answers to all samples so far.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const within = (v, lo, hi) => Number.isFinite(v) && v >= lo && v <= hi;

/** Every value as a sum over the samples a whole number of delays ago. */
export function echoed({ samples, forward, back, delay }) {
  return samples.map((x, n) => {
    let sum = x;
    for (let k = 1, w = forward + back; k * delay <= n && w !== 0; k++, w *= back) sum += w * samples[n - k * delay];
    return sum;
  });
}

/** The same sum of sizes: what a value may be off by is a part of it. */
const reached = ({ samples, forward, back, delay }) => {
  const line = echoed({ samples: samples.map(Math.abs), forward: 0, back: Math.abs(back), delay });
  return line.map((v, n) => v + (Math.abs(forward) + Math.abs(back)) * (line[n - delay] ?? 0));
};

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', end: 'number', fed: 'number', value: 'number' } };

export const VALIDATORS = {
  'samples-to-comb': {
    title: 'samples holds 1 to 4096 numbers within ±1e6',
    check: (input) => (Array.isArray(input?.samples) && input.samples.length >= 1 && input.samples.length <= 4096 && input.samples.every((v) => within(v, -1e6, 1e6)) ? null : 'samples must be 1 to 4096 numbers within ±1e6'),
  },
  'two-gains-and-a-line': {
    title: 'forward is from -1 to 1, back from -0.999 to 0.999 and delay a whole number from 1 to 1024',
    check: (input) => (within(input?.forward, -1, 1) && within(input.back, -0.999, 0.999) && Number.isInteger(input.delay) && within(input.delay, 1, 1024) ? null : 'forward must be from -1 to 1, back from -0.999 to 0.999 and delay a whole number from 1 to 1024'),
  },
};

const loudest = (v) => v.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

export const PROPERTIES = {
  'sum-of-the-echoes': {
    title: 'every value is the sum of the known answers to the samples before it',
    check(input, out) {
      const S = out.steps, reach = reached(input);
      if (!Array.isArray(S) || S.length !== input.samples.length) return `${S?.length} steps for ${input.samples.length} samples`;
      const want = echoed(input), inside = echoed({ ...input, forward: 0 });
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        const end = inside[n - input.delay] ?? 0, tol = 1e-12 * reach[n];
        if (S[n].n !== n || !(Math.abs(S[n].value - want[n]) <= tol)) return `sample ${n}: ${S[n].value}, the echoes add up to ${want[n]}`;
        if (!(Math.abs(S[n].fed - inside[n]) <= tol) || !(Math.abs(S[n].end - end) <= 1e-12 * (reach[n - input.delay] ?? 0))) return `sample ${n}: ${S[n].end} leaves the line and ${S[n].fed} is fed in, not ${end} and ${inside[n]}`;
      }
      return null;
    },
  },
  'peak-is-the-loudest': {
    title: 'peak is the size of the largest value',
    check(_input, out) {
      const top = loudest((out.steps ?? []).map((s) => s.value));
      return out.peak === top ? null : `peak is ${out.peak}, the largest value has ${top}`;
    },
  },
};

export const ORACLES = {
  'echoes-added-up': {
    title: 'the closed answer to one click, added up over the signal, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const e = c.expect ?? {}, i = c.input, is = (pair, v) => Math.abs(pair?.[0] / pair?.[1] - v) <= 1e-12;
      if (e.delay !== i.delay || `${e.samples}` !== `${i.samples}` || !is(e.forward_of, i.forward) || !is(e.back_of, i.back)) return 'expect states another filter or other samples';
      const want = echoed(i);
      return e.nums?.length === want.length && want.every((v, n) => Math.abs(e.nums[n] / e.dens[n] - v) <= 1e-9 * (1 + Math.abs(v))) ? null : `expects ${e.nums} over ${e.dens}, the echoes add up to ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect;
      return out.steps.length === e.nums.length && out.steps.every((s, n) => Math.abs(s.value - e.nums[n] / e.dens[n]) <= 1e-9 * (1 + Math.abs(s.value))) ? null : `values ${out.steps.map((s) => s.value)}, expected ${e.nums} over ${e.dens}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, nums: c.expect.nums.map((v, i) => (i ? v : v + c.expect.dens[0])) } }; },
  },
};

export const ADAPTERS = {
  'comb-samples': {
    title: 'one sample per frame: the end of the line, what is fed in and the value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { n: s.n, end: s.end, fed: s.fed, value: s.value };
      });
    },
  },
};
