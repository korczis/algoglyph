// The bubble-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/bubble-sort/algorithm.rhai. The sorted list is held to the shared sorting properties;
// the work the script reports is predicted from the input's inversion table (for each key, how many
// larger keys stand before it, counted by a Fenwick tree), never by running passes: a pass moves
// every key that still has a larger key before it one place left, so pass p exchanges the keys whose
// count is at least p, the passes that exchange are the largest count, and one quiet pass follows
// while the window is still wider than one pair. Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import {
  SORTED, caseChecks, countProperty, inversions, keysValidator, largerBefore, reference, rowsAdapter, rowsError, sumError,
} from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per pass. */
export const EVENTS = { pass: { step: 'integer', hi: 'integer', comparisons: 'integer', exchanges: 'integer', settled: 'integer' } };

/** What bubble sort must report for `keys`, rows included, predicted from the inversion table. */
export function predict(keys) {
  const n = keys.length;
  const counts = largerBefore(keys);
  const deepest = counts.reduce((m, c) => Math.max(m, c), 0);
  const passes = n < 2 ? 0 : Math.min(deepest + 1, n - 1);
  const ref = reference(keys);
  const steps = [];
  for (let p = 1; p <= passes; p++) {
    const hi = n - p;
    steps.push({ step: p, hi, comparisons: hi, exchanges: counts.filter((c) => c >= p).length, settled: ref[hi] });
  }
  const exchanges = inversions(keys);
  const comparisons = steps.reduce((s, r) => s + r.comparisons, 0);
  return { n, passes, comparisons, exchanges, writes: 2 * exchanges, steps };
}

export const VALIDATORS = { 'bubble-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'bubble-exchanges-are-inversions': countProperty(
    'the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one', 'exchanges', predict),
  'bubble-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'bubble-passes-from-inversion-table': countProperty(
    'the passes are one more than the largest count of larger keys before a key, at most n - 1', 'passes', predict),
  'bubble-comparisons-shrink-per-pass': countProperty(
    'the comparisons are n - 1 + n - 2 + ... over the passes: each pass stops one place earlier', 'comparisons', predict),
  'bubble-rows-consistent': {
    title: 'one typed row per pass, in order: its window end, its comparisons, the exchanges the inversion table predicts and the final key it leaves at the window end; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'pass', out.steps, want.steps, ['step', 'hi', 'comparisons', 'exchanges', 'settled'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

const COUNTS = ['comparisons', 'exchanges', 'writes', 'passes'];

export const ORACLES = {
  'bubble-sort-reference': {
    title: 'a reference sort, a multiset count, and every count and row predicted from the inversion table, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, COUNTS),
  },
};

export const ADAPTERS = {
  'bubble-passes': rowsAdapter('one pass per frame: the window end, its comparisons and exchanges, and the key it settles there', EVENTS, 'pass'),
};
