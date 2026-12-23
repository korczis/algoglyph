// The gnome-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/gnome-sort/algorithm.rhai. The sorted list is held to the shared sorting properties.
// The walk is predicted from the input's inversion table (for each key, how many larger keys stand
// before it, by a Fenwick tree), never by walking: the key that starts at i is carried back past
// exactly those e keys, each step back an exchange and a comparison, and the walk forward again
// repays them with e comparisons plus the one that finds the key in order, except when the key
// reaches position 0, whose step forward needs no comparison. Discovered by
// src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, keysValidator, largerBefore, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per key from the second on. */
export const EVENTS = { key: { step: 'integer', key: 'integer', from: 'integer', to: 'integer', exchanges: 'integer', comparisons: 'integer' } };

/** What gnome sort must report for `keys`, rows included, from the inversion table. */
export function predict(keys) {
  const n = keys.length;
  const counts = largerBefore(keys);
  const steps = [];
  for (let i = 1; i < n; i++) {
    const e = counts[i];
    const to = i - e;
    steps.push({ step: i, key: keys[i], from: i, to, exchanges: e, comparisons: 2 * e + (to === 0 ? 0 : 1) });
  }
  const exchanges = counts.reduce((s, c) => s + c, 0);
  const comparisons = steps.reduce((s, r) => s + r.comparisons, 0);
  return { n, comparisons, exchanges, writes: 2 * exchanges, steps };
}

export const VALIDATORS = { 'gnome-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'gnome-exchanges-are-inversions': countProperty(
    'the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one', 'exchanges', predict),
  'gnome-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'gnome-comparisons-from-inversions': countProperty(
    'the comparisons are twice the inversions plus n - 1, less one for every key that is carried to position 0', 'comparisons', predict),
  'gnome-rows-consistent': {
    title: 'one typed row per key from the second on, in order: where it started, where the inversion table puts it to rest, its exchanges and the comparisons of its walk; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'key', out.steps, want.steps, ['step', 'key', 'from', 'to', 'exchanges', 'comparisons'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'gnome-sort-reference': {
    title: 'a reference sort, a multiset count, and every count and row predicted from the inversion table, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes']),
  },
};

export const ADAPTERS = {
  'gnome-keys': rowsAdapter('one key per frame: where it started, where it came to rest, its exchanges and the comparisons of its walk', EVENTS, 'key'),
};
