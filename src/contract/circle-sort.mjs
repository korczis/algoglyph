// The circle-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/circle-sort/algorithm.rhai. The sorted list is held to the shared sorting properties.
// The comparisons of one sweep follow from n alone (ceil(len / 2) for each circle, over the halving
// tree, summed bottom-up from an explicit list of intervals); each sweep is replayed on a copy of the
// input, its circles taken from that same list, to count its exchanges, and the sweeps stop after
// the first one that exchanges nothing. Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, keysValidator, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 512;

/** The declared types of the events the package emits in `steps`: one per sweep. */
export const EVENTS = { sweep: { step: 'integer', comparisons: 'integer', exchanges: 'integer' } };

/** The circles of one sweep over [0, n - 1], in the order a sweep visits them (each before its halves). */
function circles(n) {
  const out = [];
  const stack = n >= 2 ? [[0, n - 1]] : [];
  while (stack.length) {
    const [lo, hi] = stack.pop();
    if (lo >= hi) continue;
    out.push([lo, hi]);
    const mid = lo + Math.floor((hi - lo) / 2);
    stack.push([mid + 1, hi], [lo, mid]);
  }
  return out;
}

/** The pairs one circle over [lo, hi] compares: ends inwards, then an odd middle with its right neighbour. */
function pairsOf(lo, hi) {
  const out = [];
  for (let k = 0; lo + k < hi - k; k++) out.push([lo + k, hi - k]);
  const len = hi - lo + 1;
  if (len % 2 === 1) { const mid = lo + (len - 1) / 2; out.push([mid, mid + 1]); }
  return out;
}

/** The comparisons one sweep over n keys makes: ceil(len / 2) per circle. */
export const sweepComparisons = (n) => circles(n).reduce((s, [lo, hi]) => s + Math.ceil((hi - lo + 1) / 2), 0);

/** What circle sort must report for `keys`, rows included, by replaying its sweeps. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const plan = circles(n).map(([lo, hi]) => pairsOf(lo, hi).filter(([, r]) => r <= hi));
  const steps = [];
  if (n >= 2) {
    for (let moved = 1; moved > 0;) {
      moved = 0;
      for (const pairs of plan) for (const [l, r] of pairs) if (a[l] > a[r]) { [a[l], a[r]] = [a[r], a[l]]; moved++; }
      steps.push({ step: steps.length + 1, comparisons: sweepComparisons(n), exchanges: moved });
    }
  }
  const exchanges = steps.reduce((s, r) => s + r.exchanges, 0);
  return { n, sweeps: steps.length, comparisons: steps.length * sweepComparisons(n), exchanges, writes: 2 * exchanges, steps };
}

export const VALIDATORS = { 'circle-keys-are-integers-512': keysValidator(MAX_KEYS) };

const OWN = {
  'circle-comparisons-per-sweep-from-n': countProperty(
    'the comparisons are the sweeps times what one sweep over n keys compares, ceil(len / 2) per circle of the halving tree', 'comparisons', predict),
  'circle-exchanges-replay': countProperty('the exchanges are what the sweeps make when replayed on the input', 'exchanges', predict),
  'circle-sweeps-until-quiet': countProperty('the sweeps go on until the first one that exchanges nothing', 'sweeps', predict),
  'circle-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'circle-rows-consistent': {
    title: 'one typed row per sweep, each replayed on the input: its comparisons and its exchanges, only the last quiet; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'sweep', out.steps, want.steps, ['step', 'comparisons', 'exchanges'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? (out.sweeps !== out.steps.length ? `sweeps = ${out.sweeps} but there are ${out.steps.length} rows` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'circle-sort-reference': {
    title: 'a reference sort, a multiset count, the comparisons of a sweep from n alone and every sweep replayed, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes', 'sweeps']),
  },
};

export const ADAPTERS = {
  'circle-sweeps': rowsAdapter('one sweep per frame: its comparisons and its exchanges', EVENTS, 'sweep'),
};
