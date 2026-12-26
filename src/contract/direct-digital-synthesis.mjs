// The direct-digital-synthesis entries of the contract registries (ADR 0032): the independent judge of
// algorithms/direct-digital-synthesis/algorithm.rhai. Every phase is taken from its sample's number at
// once, in whole numbers of any size, the table from the host's sine, and the period from a greatest
// common divisor; none of it calls the package's check() or its series. Discovered by
// src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';

const isInt = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
const gcd = (a, b) => (b ? gcd(b, a % b) : a);

/** The register after n samples, from its number alone. */
export const phaseAt = (input, n) => Number((BigInt(n) * BigInt(input.tuning_word)) % (1n << BigInt(input.accumulator_bits)));
export const periodOf = (input) => 2 ** input.accumulator_bits / gcd(2 ** input.accumulator_bits, input.tuning_word);
/** The table's entry at an address: the host's sine in whole steps of the output. */
export const entryAt = (input, address) => Math.floor((2 ** (input.output_bits - 1) - 1) * Math.sin((2 * Math.PI * address) / 2 ** input.table_bits) + 0.5);

/** The declared type of one step (the informative schema of the trace). */
export const EVENTS = { sample: { n: 'integer', phase: 'integer', address: 'integer', value: 'integer' } };

export const VALIDATORS = {
  'register-and-table-widths': {
    title: 'accumulator_bits is 2..32, table_bits 1..12 and at most accumulator_bits, output_bits 2..16',
    check(input) {
      if (!isInt(input?.accumulator_bits, 2, 32)) return 'accumulator_bits must be a whole number from 2 to 32';
      if (!isInt(input.table_bits, 1, Math.min(12, input.accumulator_bits))) return 'table_bits must be a whole number from 1 to 12, at most accumulator_bits';
      return isInt(input.output_bits, 2, 16) ? null : 'output_bits must be a whole number from 2 to 16';
    },
  },
  'word-below-half-the-range': {
    title: 'tuning_word is at least 1 and below half of the register\'s range; samples is 1..512 and sample_rate 1..1e9',
    check(input) {
      if (!isInt(input?.tuning_word, 1, 2 ** ((input?.accumulator_bits ?? 1) - 1) - 1)) return 'tuning_word must be a whole number from 1 to below half of the register\'s range';
      if (!isInt(input.samples, 1, 512)) return 'samples must be a whole number from 1 to 512';
      return Number.isFinite(input.sample_rate) && input.sample_rate >= 1 && input.sample_rate <= 1e9 ? null : 'sample_rate must be a number from 1 to 1e9';
    },
  },
};

const near = (a, b) => typeof a === 'number' && Math.abs(a - b) <= 1e-12 * Math.abs(b);

export const PROPERTIES = {
  'phases-are-multiples-of-the-word': {
    title: 'there is one step a sample, in order, and the phase of sample n is n times the tuning word, modulo the register\'s range',
    check(input, out) {
      const S = out.steps;
      if (!Array.isArray(S) || S.length !== input.samples) return `${S?.length} steps for ${input.samples} samples`;
      for (let n = 0; n < S.length; n++) {
        const bad = eventError(EVENTS, 'sample', S[n], `step ${n}`);
        if (bad) return bad;
        if (S[n].n !== n || S[n].phase !== phaseAt(input, n)) return `step ${n}: phase ${S[n].phase}, n·word modulo the range is ${phaseAt(input, n)}`;
      }
      return null;
    },
  },
  'addresses-are-the-top-bits': {
    title: 'each address is the top table_bits bits of its phase',
    check(input, out) {
      const cut = 2 ** (input.accumulator_bits - input.table_bits);
      const at = (out.steps ?? []).findIndex((s) => s.address !== Math.floor(s.phase / cut));
      return at < 0 ? null : `step ${at}: address ${out.steps[at].address} is not the top ${input.table_bits} bits of ${out.steps[at].phase}`;
    },
  },
  'values-are-the-rounded-sine': {
    title: 'each value is the host\'s sine at the address, rounded to a whole step of the output',
    check(input, out) {
      const at = (out.steps ?? []).findIndex((s) => s.value !== entryAt(input, s.address));
      return at < 0 ? null : `step ${at}: value ${out.steps[at].value}, the rounded sine is ${entryAt(input, out.steps[at].address)}`;
    },
  },
  'register-period-is-the-first-return': {
    title: 'the period is the range over its greatest common divisor with the word, the first sample the register returns to its start at',
    check(input, out) { return out.period === periodOf(input) ? null : `period ${out.period}, the register first returns after ${periodOf(input)}`; },
  },
  'frequency-follows-from-the-word': {
    title: 'the resolution is the sample rate over the range, and the frequency the word times it',
    check(input, out) {
      const step = input.sample_rate / 2 ** input.accumulator_bits;
      if (!near(out.resolution, step)) return `resolution ${out.resolution}, the rate over the range is ${step}`;
      return near(out.frequency, step * input.tuning_word) ? null : `frequency ${out.frequency}, the word gives ${step * input.tuning_word}`;
    },
  },
};

export const ORACLES = {
  'phase-by-number': {
    title: 'every phase from its sample\'s number in whole numbers of any size, the host\'s sine rounded, and the period from a greatest common divisor, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the closed forms, else why not. */
    caseError(c) {
      for (const v of Object.values(VALIDATORS)) if (v.check(c?.input)) return 'the case input breaks a precondition';
      if (c.expect?.period !== periodOf(c.input)) return `expects the period ${c.expect?.period}, the closed form gives ${periodOf(c.input)}`;
      const last = phaseAt(c.input, c.input.samples - 1);
      return c.expect.last_phase === last ? null : `expects the last phase ${c.expect.last_phase}, the closed form gives ${last}`;
    },
    matchesCase(c, out) {
      if (out.period !== c.expect.period) return `period ${out.period}, expected ${c.expect.period}`;
      const last = out.steps.at(-1).phase;
      return last === c.expect.last_phase ? null : `last phase ${last}, expected ${c.expect.last_phase}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, period: 2 * c.expect.period } }; },
  },
};

export const ADAPTERS = {
  'accumulator-samples': {
    title: 'one sample per frame: the register\'s phase, the table address its top bits give, and the value read there',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, k) => {
        const bad = eventError(EVENTS, 'sample', s, `trace step ${k}`);
        if (bad) throw new Error(bad);
        return { n: s.n, phase: s.phase, address: s.address, value: s.value };
      });
    },
  },
};
