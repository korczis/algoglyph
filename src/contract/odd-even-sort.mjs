// The odd-even-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/odd-even-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties; the exchanges to the inversions, counted by a Fenwick tree; the comparisons to the
// closed form (rounds / 2)(n - 1), since an odd and an even round together compare n - 1 pairs; the
// last exchange to Habermann's bound of n rounds. Each row is replayed: the round's disjoint pairs
// are ordered on a copy of the input, and the sort must stop after the first odd and even round
// with no exchange. Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, inversions, keysValidator, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per round. */
export const EVENTS = { round: { step: 'integer', start: [1, 0], comparisons: 'integer', exchanges: 'integer' } };

/** One round from `start` on `a` (changed in place): the pairs it orders and the ones it exchanged. */
function round(a, start) {
  let pairs = 0;
  let moved = 0;
  for (let i = start; i + 1 < a.length; i += 2) {
    pairs++;
    if (a[i] > a[i + 1]) { [a[i], a[i + 1]] = [a[i + 1], a[i]]; moved++; }
  }
  return { pairs, moved };
}

/** What odd-even transposition sort must report for `keys`, rows included, by replaying rounds. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const steps = [];
  let last = 0;
  if (n >= 2) {
    for (let quiet = false; !quiet;) {
      quiet = true;
      for (const start of [1, 0]) {
        const r = round(a, start);
        steps.push({ step: steps.length + 1, start, comparisons: r.pairs, exchanges: r.moved });
        if (r.moved) { quiet = false; last = steps.length; }
      }
    }
  }
  const exchanges = inversions(keys);
  return { n, rounds: steps.length, last_exchange_round: last, comparisons: (steps.length / 2) * Math.max(0, n - 1), exchanges, writes: 2 * exchanges, steps };
}

export const VALIDATORS = { 'odd-even-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'odd-even-exchanges-are-inversions': countProperty(
    'the exchanges equal the inversions of the input: each exchange of neighbours removes exactly one', 'exchanges', predict),
  'odd-even-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'odd-even-comparisons-per-round-pair': countProperty(
    'the comparisons are (rounds / 2)(n - 1): an odd and an even round together compare every adjacent pair once', 'comparisons', predict),
  'odd-even-rounds-replay': countProperty(
    'the rounds are those a replay makes until an odd and an even round both exchange nothing', 'rounds', predict),
  'odd-even-last-exchange-within-n': {
    title: 'the last exchange falls within n rounds (Habermann 1972) and is the last round the replay exchanges in',
    check(input, out) {
      const n = input.keys.length;
      const want = predict(input.keys).last_exchange_round;
      if (out.last_exchange_round > Math.max(n, 0)) return `the last exchange is in round ${out.last_exchange_round}, after the n = ${n} rounds that always suffice`;
      return out.last_exchange_round === want ? null : `the last exchange is in round ${out.last_exchange_round}, the replay's is ${want}`;
    },
  },
  'odd-even-rows-consistent': {
    title: 'one typed row per round, odd and even alternating, each replayed on the input: its pairs and its exchanges; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'round', out.steps, want.steps, ['step', 'start', 'comparisons', 'exchanges'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? (out.rounds !== out.steps.length ? `rounds = ${out.rounds} but there are ${out.steps.length} rows` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'odd-even-sort-reference': {
    title: 'a reference sort, a multiset count, the inversions, the closed-form comparisons and every round replayed, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes', 'rounds', 'last_exchange_round']),
  },
};

export const ADAPTERS = {
  'odd-even-rounds': rowsAdapter('one round per frame: odd or even pairs, its comparisons and its exchanges', EVENTS, 'round'),
};
