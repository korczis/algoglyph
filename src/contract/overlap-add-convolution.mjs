// The overlap-add-convolution entries of the contract registries (ADR 0032): the independent judge of
// algorithms/overlap-add-convolution/algorithm.rhai. It cuts nothing and transforms nothing: every value is the
// sum of the taps times the samples before it, as the convolution is defined.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const list = (v, most) => Array.isArray(v) && v.length >= 1 && v.length <= most && v.every((x) => Number.isFinite(x) && Math.abs(x) <= 1e6);

/** The convolution by its definition, or what the samples before `end` give at the place `n`. */
export function convolved({ samples, taps }, n, end = samples.length) {
  let sum = 0;
  for (let i = Math.max(0, n - end + 1); i < taps.length && i <= n; i++) sum += taps[i] * samples[n - i];
  return sum;
}

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { block: { block: 'integer', from: 'integer', taken: 'integer', tail: 'number', added: 'number' } };

export const VALIDATORS = {
  'samples-to-convolve': {
    title: 'samples holds 1 to 2048 numbers within ±1e6',
    check: (input) => (list(input?.samples, 2048) ? null : 'samples must be 1 to 2048 numbers within ±1e6'),
  },
  'taps-with-room-in-the-transform': {
    title: 'taps holds 1 to 512 numbers within ±1e6 and size is a power of two from 2 to 1024, at least twice as many',
    check: (input) => (list(input?.taps, 512) && Number.isInteger(input.size) && Number.isInteger(Math.log2(input.size)) && input.size >= 2 * input.taps.length && input.size <= 1024 ? null : 'taps must be 1 to 512 numbers within ±1e6 and size a power of two up to 1024, at least twice as many'),
  },
};

/** What rounding may leave: a share of the loudest value there could be. */
const allowed = ({ samples, taps }) => 1e-9 * taps.reduce((s, h) => s + Math.abs(h), 0) * samples.reduce((m, x) => Math.max(m, Math.abs(x)), 0);

export const PROPERTIES = {
  'values-of-the-whole-convolution': {
    title: 'every value is the sum of the taps times the samples before it, and none is missing at the end',
    check(input, out) {
      const count = input.samples.length + input.taps.length - 1, tol = allowed(input);
      if (!Array.isArray(out.values) || out.values.length !== count) return `${out.values?.length} values, the convolution has ${count}`;
      const n = out.values.findIndex((v, i) => !(Math.abs(v - convolved(input, i)) <= tol));
      return n < 0 ? null : `value ${n} is ${out.values[n]}, the taps and samples give ${convolved(input, n)}`;
    },
  },
  'blocks-with-their-tails': {
    title: 'the blocks follow each other as long as the transform has room for, and each finds the tail of the one before',
    check(input, out) {
      const { samples, taps, size } = input, hop = size - taps.length + 1, S = out.steps, tol = allowed(input);
      if (!Array.isArray(S) || S.length !== Math.ceil(samples.length / hop)) return `${S?.length} blocks, ${samples.length} samples fill ${Math.ceil(samples.length / hop)}`;
      for (const [k, s] of S.entries()) {
        const bad = eventError(EVENTS, 'block', s, `step ${k}`);
        if (bad) return bad;
        if (s.block !== k || s.from !== k * hop || s.taken !== Math.min(hop, samples.length - s.from)) return `block ${s.block} takes ${s.taken} samples from ${s.from}, not ${Math.min(hop, samples.length - k * hop)} from ${k * hop}`;
        const tail = convolved(input, s.from, s.from), added = taps[0] * samples[s.from];
        if (!(Math.abs(s.tail - tail) <= tol) || !(Math.abs(s.added - added) <= tol)) return `block ${k} finds ${s.tail} and adds ${s.added}, not ${tail} and ${added}`;
      }
      return null;
    },
  },
};

export const ORACLES = {
  'convolution-from-the-definition': {
    title: 'the sum that defines the convolution, without blocks and without a transform, apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the oracle, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      const want = Array.from({ length: c.input.samples.length + c.input.taps.length - 1 }, (_, n) => convolved(c.input, n));
      return `${c.expect?.values}` === `${want}` ? null : `expects ${c.expect?.values}, the definition gives ${want}`;
    },
    matchesCase(c, out) {
      const e = c.expect.values;
      return out.values.length === e.length && out.values.every((v, n) => Math.abs(v - e[n]) <= 1e-9 * (1 + Math.abs(e[n]))) ? null : `values ${out.values}, expected ${e}`;
    },
    contradict(c) { return { ...c, expect: { values: c.expect.values.map((v, n) => (n ? v : v + 1)) } }; },
  },
};

export const ADAPTERS = {
  'convolved-blocks': {
    title: 'one block per frame: where it starts, how much it takes, the tail it finds and what it adds',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, n) => {
        const bad = eventError(EVENTS, 'block', s, `trace step ${n}`);
        if (bad) throw new Error(bad);
        return { block: s.block, from: s.from, taken: s.taken, tail: s.tail, added: s.added };
      });
    },
  },
};
