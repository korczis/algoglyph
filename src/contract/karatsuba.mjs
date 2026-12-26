// The karatsuba entries of the contract registries (ADR 0032): the independent judge of
// algorithms/karatsuba/algorithm.rhai. The product is the schoolbook convolution over BigInt and the
// decimal integer is multiplied by BigInt itself; neither calls the package's check(). The adapter of
// the depth rows serves strassen too. Discovered by src/contract/modules.generated.mjs.
import { depthFrames, depthRows, depthRowsError, EVENTS, levelsOf } from './_depth-rows.mjs';
import { judgeWith } from './_judge.mjs';

/** The declared bounds of the package's factors (meta().params). */
export const MAX_COEFFICIENTS = 256;
export const MAX_MAGNITUDE = 1_000_000;

const isFactor = (v) => Array.isArray(v) && v.length >= 1 && v.length <= MAX_COEFFICIENTS && v.every((x) => Number.isInteger(x) && Math.abs(x) <= MAX_MAGNITUDE);

/** Every a_i·b_j summed into place over BigInt. */
export function convolution(a, b) {
  const c = Array(a.length + b.length - 1).fill(0n);
  a.forEach((x, i) => b.forEach((y, j) => { c[i + j] += BigInt(x) * BigInt(y); }));
  return c;
}
const spelled = (digits) => BigInt([...digits].reverse().join(''));
const same = (got, want) => Array.isArray(got) && got.length === want.length && got.every((v, i) => Number.isInteger(v) && BigInt(v) === want[i]);

export const VALIDATORS = {
  'factors-are-integer-lists': {
    title: 'each factor is 1 to 256 integers within one million',
    check(input) {
      for (const k of ['a', 'b']) if (!isFactor(input?.[k])) return `${k} must be 1 to ${MAX_COEFFICIENTS} integers within ±${MAX_MAGNITUDE}`;
      return null;
    },
  },
};

export const PROPERTIES = {
  'product-matches-convolution': {
    title: 'the coefficients are those of the schoolbook convolution',
    check(input, out) {
      const want = convolution(input.a, input.b);
      return same(out.product, want) ? null : `product is ${JSON.stringify(out.product)}, the convolution gives [${want.join(', ')}]`;
    },
  },
  'carried-integer-is-the-product': {
    title: 'with decimal digits as coefficients the carried integer is the product of the two integers, and it is empty otherwise',
    check(input, out) {
      const digits = [...input.a, ...input.b].every((v) => v >= 0 && v <= 9);
      const want = digits ? String(spelled(input.a) * spelled(input.b)) : '';
      return out.integer === want ? null : `integer is ${JSON.stringify(out.integer)}, not ${JSON.stringify(want)}`;
    },
  },
  'karatsuba-depth-rows-replay': {
    title: 'each depth has three times the calls of the one above on half the size, and the rows add up to the totals',
    check(input, out) {
      const levels = levelsOf(Math.max(input.a.length, input.b.length));
      if (out.levels !== levels || out.n !== 2 ** levels) return `n = ${out.n} after ${out.levels} levels, the factors need ${2 ** levels} after ${levels}`;
      return depthRowsError(out, depthRows(out.n, 3, (s) => 6 * s - 5));
    },
  },
  'schoolbook-count': {
    title: 'the schoolbook count is the product of the two lengths',
    check: (input, out) => (out.schoolbook === input.a.length * input.b.length ? null : `schoolbook is ${out.schoolbook}, not ${input.a.length * input.b.length}`),
  },
};

export const ORACLES = {
  'karatsuba-reference': {
    title: 'the schoolbook convolution and the integer product over BigInt, and a replay of the depth rows, all written apart from the package',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case agrees with the convolution, else why not. */
    caseError(c) {
      const refused = VALIDATORS['factors-are-integer-lists'].check(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = convolution(c.input.a, c.input.b);
      if (!same(c.expect?.product, want)) return `expects ${JSON.stringify(c.expect?.product)}, the convolution gives [${want.join(', ')}]`;
      const levels = levelsOf(Math.max(c.input.a.length, c.input.b.length));
      return c.expect.levels === levels && c.expect.multiplications === 3 ** levels ? null : `expects ${c.expect.multiplications} multiplications on ${c.expect.levels} levels, not ${3 ** levels} on ${levels}`;
    },
    matchesCase(c, out) {
      for (const k of ['product', 'levels', 'multiplications']) if (JSON.stringify(out[k]) !== JSON.stringify(c.expect[k])) return `${k} is ${JSON.stringify(out[k])}, expected ${JSON.stringify(c.expect[k])}`;
      return null;
    },
    contradict: (c) => ({ ...c, expect: { ...c.expect, product: c.expect.product.map((v) => v + 1) } }),
  },
};

export const ADAPTERS = {
  'recursion-depth-rows': {
    title: 'one depth of the recursion per frame: its calls, their size and their own cost, from the rows the script itself emitted',
    events: EVENTS,
    frames: depthFrames,
  },
};
