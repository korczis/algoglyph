// The shaker-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/shaker-sort/algorithm.rhai. The sorted list is held to the shared sorting properties;
// the exchanges to the inversions, counted by a Fenwick tree; the comparisons to n(n - 1)/2 at most.
// Each sweep is replayed on a copy of the input: a forward sweep carries the larger key of each
// pair right, a backward sweep the smaller left, and the window's end moves to the last exchange.
// Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, inversions, keysValidator, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per sweep. */
export const EVENTS = {
  sweep: { step: 'integer', pass: 'integer', direction: ['forward', 'backward'], from: 'integer', to: 'integer', comparisons: 'integer', exchanges: 'integer', bound: 'integer' },
};

/** What cocktail shaker sort must report for `keys`, rows included, by replaying its sweeps. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const steps = [];
  let lo = 0;
  let hi = n - 1;
  let passes = 0;
  const sweep = (direction, from, to, pairs) => {
    let bound = direction === 'forward' ? from : to;
    let moved = 0;
    for (const j of pairs) {
      if (a[j] > a[j + 1]) { [a[j], a[j + 1]] = [a[j + 1], a[j]]; moved++; bound = direction === 'forward' ? j : j + 1; }
    }
    steps.push({ step: steps.length + 1, pass: passes, direction, from, to, comparisons: pairs.length, exchanges: moved, bound });
    return bound;
  };
  const range = (x, y) => Array.from({ length: Math.max(0, y - x) }, (_, k) => x + k);
  while (lo < hi) {
    passes++;
    hi = sweep('forward', lo, hi, range(lo, hi));
    lo = sweep('backward', lo, hi, range(lo, hi).reverse());
  }
  const exchanges = inversions(keys);
  return { n, passes, comparisons: steps.reduce((s, r) => s + r.comparisons, 0), exchanges, writes: 2 * exchanges, steps };
}

export const VALIDATORS = { 'shaker-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'shaker-exchanges-are-inversions': countProperty(
    'the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one', 'exchanges', predict),
  'shaker-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'shaker-comparisons-within-all-pairs': {
    title: 'the comparisons never exceed n(n - 1)/2, and equal what the replayed sweeps compare',
    check(input, out) {
      const n = input.keys.length;
      if (out.comparisons > (n * (n - 1)) / 2) return `${out.comparisons} comparisons exceed n(n - 1)/2 = ${(n * (n - 1)) / 2}`;
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the replayed sweeps make ${want}`;
    },
  },
  'shaker-passes-replay': countProperty('the passes are the forward and backward sweep pairs a replay makes until the window closes', 'passes', predict),
  'shaker-rows-consistent': {
    title: 'one typed row per sweep, forward and backward alternating, each replayed on the input: its window, its comparisons, its exchanges and where it moved that end of the window; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'sweep', out.steps, want.steps, ['step', 'pass', 'direction', 'from', 'to', 'comparisons', 'exchanges', 'bound'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'shaker-sort-reference': {
    title: 'a reference sort, a multiset count, the inversions and every sweep replayed, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes', 'passes']),
  },
};

export const ADAPTERS = {
  'shaker-sweeps': rowsAdapter('one sweep per frame: its direction and window, its comparisons and exchanges, and the new end of the window', EVENTS, 'sweep'),
};
