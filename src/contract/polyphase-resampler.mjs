// The polyphase-resampler entries of the contract registries (ADR 0032): the independent judge of
// algorithms/polyphase-resampler/algorithm.rhai. The zeros are really written and the whole filter is
// run over them, value by value; none of it knows a phase or calls the package's check(). Discovered
// by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const numbers = (v, most) => Array.isArray(v) && v.length >= 1 && v.length <= most && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);

/** Every down-th value of the filter over the zero-stuffed signal, and how many products met no zero. */
export function throughZeros({ samples, up, down, filter }) {
  const wide = new Float64Array(samples.length * up), values = [];
  samples.forEach((x, n) => { wide[n * up] = x; });
  let met = 0;
  for (let at = 0; at < wide.length; at += down) {
    let sum = 0;
    for (let j = 0; j < filter.length && j <= at; j++) { sum += filter[j] * wide[at - j]; if ((at - j) % up === 0) met++; }
    values.push(sum);
  }
  return { values, met };
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { output: { m: 'integer', newest: 'integer', phase: 'integer', value: 'number' } };

export const VALIDATORS = {
  'signal-and-filter': {
    title: 'samples holds 1 to 512 numbers and filter 1 to 1024, all within ±1e6',
    check(input) {
      if (!numbers(input?.samples, 512)) return 'samples must hold 1 to 512 numbers within ±1e6';
      return numbers(input.filter, 1024) ? null : 'filter must hold 1 to 1024 numbers within ±1e6';
    },
  },
  'whole-ratio': {
    title: 'up and down are whole numbers from 1 to 64, and at most 4096 values come out',
    check(input) {
      if (!isInt(input?.up, 1, 64) || !isInt(input.down, 1, 64)) return 'up and down must be whole numbers from 1 to 64';
      return Math.ceil((input.samples?.length * input.up) / input.down) > 4096 ? 'more than 4096 values would come out' : null;
    },
  },
};

export const PROPERTIES = {
  'places-in-the-fast-rate': {
    title: 'there is one step an output, in order, and its newest sample and phase make up the place m·down of the fast rate',
    check(input, out) {
      const S = out.steps, want = Math.ceil((input.samples.length * input.up) / input.down);
      if (!Array.isArray(S) || S.length !== want) return `${S?.length} outputs, the ratio gives ${want}`;
      for (let m = 0; m < S.length; m++) {
        const bad = eventError(EVENTS, 'output', S[m], `step ${m}`);
        if (bad) return bad;
        const at = m * input.down;
        if (S[m].m !== m || S[m].newest !== Math.floor(at / input.up) || S[m].phase !== at % input.up) return `step ${m}: sample ${S[m].newest} and phase ${S[m].phase} for the place ${at}`;
      }
      return null;
    },
  },
  'values-are-the-whole-convolution': {
    title: 'every value is that of the whole filter over the signal with its zeros written',
    check(input, out) {
      const { values } = throughZeros(input);
      // what a value may be off by is a part of its own terms
      const sizes = throughZeros({ ...input, samples: input.samples.map(Math.abs), filter: input.filter.map(Math.abs) }).values;
      const at = (out.steps ?? []).findIndex((s, m) => !(Math.abs(s.value - values[m]) <= 1e-12 * sizes[m]));
      return at < 0 ? null : `step ${at}: value ${out.steps[at].value}, the convolution gives ${values[at]}`;
    },
  },
  'gains-of-the-phases': {
    title: 'each gain is the sum of its phase of the filter',
    check(input, out) {
      const want = Array(input.up).fill(0), sizes = Array(input.up).fill(0);
      input.filter.forEach((c, j) => { want[j % input.up] += c; sizes[j % input.up] += Math.abs(c); });
      return out.gains?.length === want.length && want.every((g, r) => Math.abs(out.gains[r] - g) <= 1e-12 * sizes[r]) ? null : `gains ${out.gains}, the phases add up to ${want}`;
    },
  },
  'only-real-samples-multiplied': {
    title: 'the multiplications are the products that meet a sample and not a zero, and stuffed is every coefficient at every place',
    check(input, out) {
      const { met } = throughZeros(input), all = input.samples.length * input.up * input.filter.length;
      return out.multiplications === met && out.stuffed === all ? null : `${out.multiplications} of ${out.stuffed} multiplications, ${met} of ${all} meet a sample`;
    },
  },
};

export const ORACLES = {
  'zeros-written': {
    title: 'the zeros written, the whole filter run over them and every down-th value kept, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const { values } = throughZeros(c.input);
      return `${c.expect?.values}` === `${values.map((v) => v + 0)}` ? null : `expects ${c.expect?.values}, the convolution gives ${values}`;
    },
    matchesCase(c, out) {
      const got = out.steps.map((s) => s.value);
      return got.length === c.expect.values.length && got.every((v, m) => v === c.expect.values[m]) ? null : `values ${got}, expected ${c.expect.values}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, values: c.expect.values.map((v) => v + 1) } }; },
  },
};

export const ADAPTERS = {
  'resampled-outputs': {
    title: 'one output per frame: the newest sample it needs, the phase of the filter it starts at, and its value',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'output', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { m: s.m, newest: s.newest, phase: s.phase, value: s.value };
      });
    },
  },
};
