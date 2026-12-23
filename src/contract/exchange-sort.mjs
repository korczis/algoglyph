// The exchange-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/exchange-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties. The work is predicted without comparing and exchanging pairs: the scan of position i
// exchanges once per new smallest key it meets (the strict running minima of the keys after i),
// and its effect is a rotation of the keys at those record positions, the last record to i and
// each earlier one a record further on. The comparisons are the closed form n(n - 1)/2.
// Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, inversions, keysValidator, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per position but the last. */
export const EVENTS = { position: { step: 'integer', position: 'integer', comparisons: 'integer', exchanges: 'integer', key: 'integer' } };

/** What exchange sort must report for `keys`, rows included, by rotating the record positions. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const steps = [];
  for (let i = 0; i + 1 < n; i++) {
    const at = [i];
    for (let j = i + 1; j < n; j++) if (a[j] < a[at.at(-1)]) at.push(j);
    const held = at.map((p) => a[p]);
    a[at[0]] = held.at(-1);
    for (let t = 1; t < at.length; t++) a[at[t]] = held[t - 1];
    steps.push({ step: i + 1, position: i, comparisons: n - 1 - i, exchanges: at.length - 1, key: a[i] });
  }
  const exchanges = steps.reduce((s, r) => s + r.exchanges, 0);
  return { n, comparisons: (n * (n - 1)) / 2, exchanges, writes: 2 * exchanges, steps, sorted: a };
}

export const VALIDATORS = { 'exchange-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'exchange-comparisons-are-all-pairs': countProperty(
    'the comparisons are n(n - 1)/2 on every input: every pair of positions is compared once', 'comparisons', predict),
  'exchange-exchanges-are-running-minima': countProperty(
    'the exchanges are, summed over the positions, the new smallest keys each scan meets after its position', 'exchanges', predict),
  'exchange-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'exchange-writes-within-twice-inversions': {
    title: 'the array writes never exceed twice the inversions of the input',
    check(input, out) {
      const most = 2 * inversions(input.keys);
      return out.writes <= most ? null : `${out.writes} writes, twice the ${most / 2} inversions is ${most}`;
    },
  },
  'exchange-rows-consistent': {
    title: 'one typed row per position but the last, in order, replayed by rotating the record positions: its comparisons, its exchanges and the smallest key it ends with; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'position', out.steps, want.steps, ['step', 'position', 'comparisons', 'exchanges', 'key'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'exchange-sort-reference': {
    title: 'a reference sort, a multiset count, the closed-form comparisons and every exchange predicted by rotating record positions, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes']),
  },
};

export const ADAPTERS = {
  'exchange-positions': rowsAdapter('one position per frame: its scan, its exchanges and the smallest key it ends with', EVENTS, 'position'),
};
