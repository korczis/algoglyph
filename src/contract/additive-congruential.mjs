// The additive-congruential entries of the contract registries (ADR 0032): the independent judge of
// algorithms/additive-congruential/algorithm.rhai. The table is drawn with Math.imul where the
// package multiplies in 16-bit halves, the numbers are read as one list with no circular table, and
// the statistics come from exact sums. It never calls the package's check(). Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';
import { statisticsError } from './_stream-statistics.mjs';

/** The declared bounds of the package's parameters (meta().params). */
export const LIMITS = { seed: [0, 2 ** 31 - 1], count: [2, 65536] };
export const WORD = 2 ** 30;
/** How many numbers the trace tells about, at most. */
export const TRACED = 24;

/** The 55 starting words: mulberry32 draws in [0, 1) scaled to 30 bits, the first made odd. */
export function tableOf(seed) {
  let a = seed | 0;
  const draw = () => {
    a = (a + 0x6d2b79f5) | 0;
    let z = Math.imul(a ^ (a >>> 15), a | 1);
    z ^= z + Math.imul(z ^ (z >>> 7), z | 61);
    return ((z ^ (z >>> 14)) >>> 0) / 2 ** 32;
  };
  const t = Array.from({ length: 55 }, () => Math.floor(draw() * WORD));
  t[0] |= 1;
  return t;
}

/** The table and the numbers after it, as one list. */
export function sequence(seed, count) {
  const xs = tableOf(seed);
  while (xs.length < 55 + count) xs.push((xs.at(-24) + xs.at(-55)) % WORD);
  return xs;
}

const firstDifference = (got, want) => (Array.isArray(got) && got.length === want.length ? want.findIndex((v, i) => got[i] !== v) : -2);
function listError(name, got, want) {
  const i = firstDifference(got, want);
  if (i === -1) return null;
  return i === -2 ? `${name} holds ${got?.length ?? 'no'} numbers, not ${want.length}` : `${name}[${i}] is ${got[i]}, not ${want[i]}`;
}

/** The declared type of a trace row (the informative schema of the trace). */
export const EVENTS = { sum: { back_55: 'integer', back_24: 'integer', outcome: ['fits', 'wraps'], value: 'integer' } };

export const VALIDATORS = {
  'lagged-request-in-range': {
    title: 'the seed is an integer from 0 to 2^31 - 1 and the count one from 2 to 65536',
    check(input) {
      for (const [k, [min, max]] of Object.entries(LIMITS)) if (!Number.isInteger(input?.[k]) || input[k] < min || input[k] > max) return `${k} must be an integer from ${min} to ${max}`;
      return null;
    },
  },
};

export const PROPERTIES = {
  'table-from-the-seed': {
    title: 'the table holds the 55 words the seed gives, the first one odd',
    check: (input, out) => listError('table', out.table, tableOf(input.seed)),
  },
  'numbers-are-lagged-sums': {
    title: 'every number is the sum of the words 24 and 55 places back, modulo 2^30',
    check: (input, out) => listError('values', out.values, sequence(input.seed, input.count).slice(55)),
  },
  'lowest-bit-relation-counted': {
    title: 'the lowest bit follows the two lagged bits for every number, and all of them are counted',
    check: (input, out) => (out.bit_relation_held === input.count ? null : `bit_relation_held is ${out.bit_relation_held} of ${input.count} numbers`),
  },
  'lagged-statistics': {
    title: 'χ² and the serial correlation are those of the numbers, from exact sums',
    check: (_input, out) => statisticsError(out, WORD),
  },
  'lagged-trace-replays': {
    title: 'the first rows show the two words of each sum and whether it passed 2^30',
    check(input, out) {
      const xs = sequence(input.seed, Math.min(input.count, TRACED));
      if (!Array.isArray(out.steps) || out.steps.length !== xs.length - 55) return `the trace has ${out.steps?.length ?? 'no'} rows, not ${xs.length - 55}`;
      for (const [i, s] of out.steps.entries()) {
        const n = 55 + i;
        const want = { back_55: xs[n - 55], back_24: xs[n - 24], outcome: xs[n - 55] + xs[n - 24] < WORD ? 'fits' : 'wraps', value: xs[n] };
        for (const [k, v] of Object.entries(want)) if (s?.[k] !== v) return `number ${i + 1} has ${k} ${s?.[k]}, the list gives ${v}`;
      }
      return null;
    },
  },
};

export const ORACLES = {
  'lagged-reference': {
    title: 'the table and the numbers as one list, the statistics from exact sums, written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the list, else why not. */
    caseError(c) {
      const refused = VALIDATORS['lagged-request-in-range'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      return listError('expected values', c.expect?.values, sequence(c.input.seed, c.input.count).slice(55));
    },
    matchesCase: (c, out) => listError('values', out.values, c.expect.values),
    contradict: (c) => ({ ...c, expect: { ...c.expect, values: c.expect.values.map((v, i) => (i ? v : v + 1)) } }),
  },
};

export const ADAPTERS = {
  'lagged-sums': {
    title: 'one number per frame: the two words it is the sum of, whether 2^30 was taken off, and the number',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'sum', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { number: i + 1, back_55: s.back_55, back_24: s.back_24, outcome: s.outcome, value: s.value };
      });
    },
  },
};
