// The double-selection-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/double-selection-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties. Each pass over the middle lo..hi is replayed on a copy of the input: its minimum is the
// leftmost smallest key, its maximum the rightmost largest, and its comparisons follow from the
// scan without running it, 2(hi - lo) less one for every new strict minimum met after lo (a key that
// lowers the minimum is never compared with the maximum). There are floor(n / 2) passes.
// Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, keysValidator, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per pass. */
export const EVENTS = {
  pass: { step: 'integer', lo: 'integer', hi: 'integer', min: 'integer', max: 'integer', comparisons: 'integer', exchanges: 'integer' },
};

/** What double selection sort must report for `keys`, rows included, by replaying each pass. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const steps = [];
  for (let lo = 0, hi = n - 1; lo < hi; lo++, hi--) {
    const middle = a.slice(lo, hi + 1);
    const least = Math.min(...middle);
    const most = Math.max(...middle);
    const min = lo + middle.indexOf(least);
    const max = lo + middle.lastIndexOf(most);
    let records = 0;
    for (let j = lo + 1, run = a[lo]; j <= hi; j++) if (a[j] < run) { records++; run = a[j]; }
    let x = 0;
    if (min !== lo) { [a[lo], a[min]] = [a[min], a[lo]]; x++; }
    const from = max === lo ? min : max;
    if (from !== hi) { [a[hi], a[from]] = [a[from], a[hi]]; x++; }
    steps.push({ step: steps.length + 1, lo, hi, min, max, comparisons: 2 * (hi - lo) - records, exchanges: x });
  }
  const exchanges = steps.reduce((s, r) => s + r.exchanges, 0);
  return { n, passes: steps.length, comparisons: steps.reduce((s, r) => s + r.comparisons, 0), exchanges, writes: 2 * exchanges, steps };
}

const quarter = (n) => Math.floor((n * n) / 4);

export const VALIDATORS = { 'double-selection-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'double-selection-passes-are-half-n': {
    title: 'the passes are floor(n / 2): each takes one key to each end of the middle',
    check(input, out) {
      const want = Math.floor(input.keys.length / 2);
      return out.passes === want ? null : `${out.passes} passes, floor(n / 2) is ${want}`;
    },
  },
  'double-selection-comparisons-from-records': {
    title: 'the comparisons lie between floor(n^2 / 4) and 2 floor(n^2 / 4), and equal 2(hi - lo) per pass less the new strict minima its scan meets',
    check(input, out) {
      const n = input.keys.length;
      if (out.comparisons < quarter(n) || out.comparisons > 2 * quarter(n)) return `${out.comparisons} comparisons, outside ${quarter(n)}..${2 * quarter(n)}`;
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the records predict ${want}`;
    },
  },
  'double-selection-exchanges-replay': countProperty('the exchanges are those the replayed passes make, at most two a pass', 'exchanges', predict),
  'double-selection-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'double-selection-rows-consistent': {
    title: 'one typed row per pass, each replayed on the input: its middle, the leftmost minimum and rightmost maximum it found, its comparisons and exchanges; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'pass', out.steps, want.steps, ['step', 'lo', 'hi', 'min', 'max', 'comparisons', 'exchanges'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'double-selection-sort-reference': {
    title: 'a reference sort, a multiset count, the comparisons from the scans\' records and every pass replayed, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes', 'passes']),
  },
};

export const ADAPTERS = {
  'double-selection-passes': rowsAdapter('one pass per frame: its middle, the minimum and maximum it found, its comparisons and exchanges', EVENTS, 'pass'),
};
