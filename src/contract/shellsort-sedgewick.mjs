// The shellsort-sedgewick entries of the contract registries (ADR 0032): the independent judge of
// algorithms/shellsort-sedgewick/algorithm.rhai. The same judge as shellsort-knuth's
// (src/contract/shellsort-knuth.mjs: a reference sort, a multiset count, every pass predicted from
// its h-chains and the rows replayed), with Sedgewick's 1986 increments 4^k + 3·2^(k − 1) + 1
// below n, largest first, then 1, computed from the closed form for each k. Discovered by
// src/contract/modules.generated.mjs.
import { predictWith, shellsortEntries } from './shellsort-knuth.mjs';

export const MAX_KEYS = 1024;

/** Sedgewick's increments below n, largest first, then 1: 4^k + 3·2^(k − 1) + 1 for k = 1, 2, … */
export function sedgewickGaps(n) {
  const hs = [];
  for (let k = 1; 4 ** k + 3 * 2 ** (k - 1) + 1 < n; k++) hs.unshift(4 ** k + 3 * 2 ** (k - 1) + 1);
  return [...hs, 1];
}

export const predict = (keys) => predictWith(keys, sedgewickGaps(keys.length));

const SEDGEWICK = shellsortEntries('shellsort-sedgewick', sedgewickGaps, 'Sedgewick\'s 4^k + 3·2^(k − 1) + 1', MAX_KEYS);
export const VALIDATORS = SEDGEWICK.VALIDATORS;
export const PROPERTIES = SEDGEWICK.PROPERTIES;
export const ORACLES = SEDGEWICK.ORACLES;
export const ADAPTERS = SEDGEWICK.ADAPTERS;
