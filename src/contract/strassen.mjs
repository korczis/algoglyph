// The strassen entries of the contract registries (ADR 0032): the independent judge of
// algorithms/strassen/algorithm.rhai. The product is the row-by-column sum over BigInt; it never
// calls the package's check(). Its depth rows are read by karatsuba's adapter. Discovered by
// src/contract/modules.generated.mjs (npm run contract).
import { depthRows, depthRowsError, levelsOf } from './_depth-rows.mjs';
import { judgeWith } from './_judge.mjs';

/** The declared bounds of the package's operands (meta().params). */
export const MAX_SIDE = 32;
export const MAX_MAGNITUDE = 1_000_000;

const isMatrix = (m) => Array.isArray(m) && [1, 2, 4, 8, 16, MAX_SIDE].includes(m.length)
  && m.every((row) => Array.isArray(row) && row.length === m.length && row.every((v) => Number.isInteger(v) && Math.abs(v) <= MAX_MAGNITUDE));

/** Row i of A times column j of B over BigInt. */
export const rowByColumn = (a, b) => a.map((row) => b[0].map((_, j) => row.reduce((s, v, t) => s + BigInt(v) * BigInt(b[t][j]), 0n)));
const text = (m) => JSON.stringify(m?.map?.((row) => row?.map?.(String)));

export const VALIDATORS = {
  'operands-are-square-powers-of-two': {
    title: 'two square matrices of one side, a power of two up to 32, of integers within one million',
    check(input) {
      for (const k of ['a', 'b']) if (!isMatrix(input?.[k])) return `${k} must be a square matrix, its side a power of two up to ${MAX_SIDE}, of integers within ±${MAX_MAGNITUDE}`;
      return input.a.length === input.b.length ? null : 'a and b must have the same side';
    },
  },
};

export const PROPERTIES = {
  'matrix-matches-row-by-column': {
    title: 'every entry is the row of A times the column of B',
    check(input, out) {
      const want = rowByColumn(input.a, input.b);
      return text(out.c) === text(want) ? null : `c is ${text(out.c)}, row by column gives ${text(want)}`;
    },
  },
  'strassen-depth-rows-replay': {
    title: 'each depth has seven times the calls of the one above on half the side, and the rows add up to the totals',
    check(input, out) {
      const n = input.a.length;
      if (out.n !== n || out.levels !== levelsOf(n)) return `n = ${out.n} with ${out.levels} levels, the operands have side ${n}`;
      return depthRowsError(out, depthRows(n, 7, (s) => 18 * (s / 2) ** 2));
    },
  },
  'triple-loop-count': {
    title: 'the triple loop would make the side cubed multiplications',
    check: (input, out) => (out.triple_loop === input.a.length ** 3 ? null : `triple_loop is ${out.triple_loop}, not ${input.a.length ** 3}`),
  },
};

export const ORACLES = {
  'strassen-reference': {
    title: 'the row-by-column product over BigInt and a replay of the depth rows, both written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the row-by-column product, else why not. */
    caseError(c) {
      const refused = VALIDATORS['operands-are-square-powers-of-two'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = rowByColumn(c.input.a, c.input.b);
      if (text(c.expect?.c) !== text(want)) return `expects ${text(c.expect?.c)}, row by column gives ${text(want)}`;
      const m = 7 ** levelsOf(c.input.a.length);
      return c.expect.multiplications === m ? null : `expects ${c.expect.multiplications} multiplications, not ${m}`;
    },
    matchesCase(c, out) {
      for (const k of ['c', 'multiplications']) if (JSON.stringify(out[k]) !== JSON.stringify(c.expect[k])) return `${k} is ${JSON.stringify(out[k])}, expected ${JSON.stringify(c.expect[k])}`;
      return null;
    },
    contradict: (c) => ({ ...c, expect: { ...c.expect, c: c.expect.c.map((row) => row.map((v) => v + 1)) } }),
  },
};
