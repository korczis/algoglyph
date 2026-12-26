// The horner-evaluation entries of the contract registries (ADR 0032): the independent judge of
// algorithms/horner-evaluation/algorithm.rhai. Each value is the power sum over BigInt, every power
// raised on its own, and the nested rows are replayed; neither calls the package's check().
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { judgeWith } from './_judge.mjs';

/** The declared bounds of the package's request (meta().params). */
export const MAX_COEFFICIENTS = 17;
export const MAX_POINTS = 256;
const EXACT = 2n ** 53n;

const isInts = (v, max) => Array.isArray(v) && v.length >= 1 && v.length <= max && v.every((x) => Number.isSafeInteger(x));
const abs = (v) => (v < 0n ? -v : v);

/** Σ a_k·x^k over BigInt, each power by exponentiation: it shares no step with the nesting. */
export const powerSum = (a, x) => a.reduce((s, c, k) => s + BigInt(c) * BigInt(x) ** BigInt(k), 0n);

/** (Σ|a_k|)·max(1, |x|)^n, which bounds every partial value of every method. */
const reach = (a, x) => {
  const q = abs(BigInt(x));
  return a.reduce((s, c) => s + abs(BigInt(c)), 0n) * (q > 1n ? q : 1n) ** BigInt(a.length - 1);
};

export const VALIDATORS = {
  'polynomial-is-integers': {
    title: '1 to 17 integer coefficients and 1 to 256 integer points',
    check(input) {
      if (!isInts(input?.coefficients, MAX_COEFFICIENTS)) return `coefficients must be 1 to ${MAX_COEFFICIENTS} integers`;
      return isInts(input?.points, MAX_POINTS) ? null : `points must be 1 to ${MAX_POINTS} integers`;
    },
  },
  'values-stay-exact': {
    title: 'no partial value passes 2^53',
    check(input) {
      if (!Array.isArray(input?.coefficients) || !Array.isArray(input?.points)) return 'there is no polynomial to bound';
      const x = input.points.find((p) => reach(input.coefficients, p) > EXACT);
      return x === undefined ? null : `at x = ${x} a value could pass 2^53`;
    },
  },
};

export const PROPERTIES = {
  'values-match-power-sum': {
    title: 'the value at every point is the sum of a_k times x^k, each power raised on its own',
    check(input, out) {
      if (!Array.isArray(out.values) || out.values.length !== input.points.length) return `there are ${out.values?.length ?? 'no'} values for ${input.points.length} points`;
      for (const [i, x] of input.points.entries()) {
        const want = powerSum(input.coefficients, x);
        if (!Number.isInteger(out.values[i]) || BigInt(out.values[i]) !== want) return `p(${x}) is ${out.values[i]}, the power sum gives ${want}`;
      }
      return null;
    },
  },
  'nested-rows-replay': {
    title: 'every row starts at the leading coefficient, each next value is the one before times x plus the next coefficient, and it ends at p(x)',
    check(input, out) {
      const { coefficients: a, points } = input;
      if (!Array.isArray(out.nested) || out.nested.length !== points.length) return `there are ${out.nested?.length ?? 'no'} rows for ${points.length} points`;
      for (const [i, x] of points.entries()) {
        const row = out.nested[i];
        if (!Array.isArray(row) || row.length !== a.length) return `the row at x = ${x} does not hold ${a.length} values`;
        let b = 0n;
        for (const [j, v] of row.entries()) {
          b = b * BigInt(x) + BigInt(a[a.length - 1 - j]);
          if (!Number.isInteger(v) || BigInt(v) !== b) return `at x = ${x}, value ${j + 1} of the row is ${v}, the replay gives ${b}`;
        }
        if (row.at(-1) !== out.values?.[i]) return `the row at x = ${x} ends at ${row.at(-1)}, the value is ${out.values?.[i]}`;
      }
      return null;
    },
  },
  'methods-agree': {
    title: 'the three methods differ nowhere: the arithmetic is exact',
    check: (_input, out) => (out.largest_difference === 0 ? null : `the methods differ by ${out.largest_difference}`),
  },
  'operation-counts': {
    title: 'n multiplications and n additions an evaluation, against 2n - 1 with carried powers and n(n + 1)/2 from scratch, and the totals over the points',
    check(input, out) {
      const n = input.coefficients.length - 1;
      const m = input.points.length;
      const carried = n === 0 ? 0 : 2 * n - 1;
      const scratch = (n * (n + 1)) / 2;
      const want = {
        degree: n, horner_multiplications: n, horner_additions: n, additions_each: n,
        running_multiplications: carried, scratch_multiplications: scratch,
        total_horner_multiplications: m * n, total_running_multiplications: m * carried, total_scratch_multiplications: m * scratch,
      };
      for (const [k, v] of Object.entries(want)) if (out[k] !== v) return `${k} is ${out[k]}, not ${v}`;
      return null;
    },
  },
};

export const ORACLES = {
  'horner-evaluation-reference': {
    title: 'the power sum over BigInt at every point, and a replay of every nested row, both written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the power sum, else why not. */
    caseError(c) {
      const i = c?.input ?? {};
      const refused = VALIDATORS['polynomial-is-integers'].check(i) ?? VALIDATORS['values-stay-exact'].check(i);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = i.points.map((x) => String(powerSum(i.coefficients, x)));
      return JSON.stringify(c.expect?.values?.map(String)) === JSON.stringify(want) ? null : `expects ${JSON.stringify(c.expect?.values)}, the power sum gives [${want.join(', ')}]`;
    },
    matchesCase: (c, out) => (JSON.stringify(out.values) === JSON.stringify(c.expect.values) ? null : `values ${JSON.stringify(out.values)}, expected ${JSON.stringify(c.expect.values)}`),
    contradict: (c) => ({ ...c, expect: { ...c.expect, values: c.expect.values.map((v) => v + 1) } }),
  },
};

export const ADAPTERS = {
  'horner-rows': {
    title: 'one point per frame: the nested values from the leading coefficient to p(x), from the rows the script itself emitted',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((row, i) => {
        if (!Array.isArray(row) || !row.length || !row.every((v) => Number.isInteger(v))) throw new Error(`trace step ${i + 1} is not a row of integers`);
        return { point: i + 1, nested: row.join(' → '), value: row.at(-1) };
      });
    },
  },
};
