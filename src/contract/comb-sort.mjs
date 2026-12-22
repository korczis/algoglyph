// The comb-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/comb-sort/algorithm.rhai. The sorted list is held to the shared sorting properties.
// The gaps are the closed shrink sequence g -> max(1, floor(10g / 13)) from n, then 1 until a pass
// exchanges nothing; each pass with gap g compares the n - g pairs g apart. Each pass is replayed
// on a copy of the input to count its exchanges. Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, keysValidator, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 512;

/** The declared types of the events the package emits in `steps`: one per pass. */
export const EVENTS = { pass: { step: 'integer', gap: 'integer', comparisons: 'integer', exchanges: 'integer' } };

/** The shrinking gaps from n down to the first 1: n -> max(1, floor(10g / 13)). */
export function shrinkGaps(n) {
  const out = [];
  let g = n;
  do { g = Math.max(1, Math.floor((10 * g) / 13)); out.push(g); } while (g > 1);
  return out;
}

/** What comb sort must report for `keys`, rows included: the shrink sequence, each pass replayed. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const steps = [];
  const pass = (gap) => {
    let moved = 0;
    for (let i = 0; i + gap < n; i++) if (a[i] > a[i + gap]) { [a[i], a[i + gap]] = [a[i + gap], a[i]]; moved++; }
    steps.push({ step: steps.length + 1, gap, comparisons: Math.max(0, n - gap), exchanges: moved });
    return moved;
  };
  for (const g of shrinkGaps(n).slice(0, -1)) pass(g);
  while (pass(1) > 0);
  const exchanges = steps.reduce((s, r) => s + r.exchanges, 0);
  return { n, passes: steps.length, gaps: steps.map((r) => r.gap), comparisons: steps.reduce((s, r) => s + r.comparisons, 0), exchanges, writes: 2 * exchanges, steps };
}

export const VALIDATORS = { 'comb-keys-are-integers-512': keysValidator(MAX_KEYS) };

const OWN = {
  'comb-gaps-shrink-by-13-tenths': countProperty(
    'the gaps are the shrink sequence n -> floor(10g / 13), at least 1, then gap 1 until a pass exchanges nothing', 'gaps', predict),
  'comb-comparisons-are-n-minus-gap': countProperty('the comparisons are n - g summed over the passes', 'comparisons', predict),
  'comb-exchanges-replay': countProperty('the exchanges are what the passes make when replayed on the input', 'exchanges', predict),
  'comb-writes-are-two-per-exchange': countProperty('the array writes are two per exchange', 'writes', predict),
  'comb-rows-consistent': {
    title: 'one typed row per pass, each replayed on the input: its gap, its n - gap comparisons and its exchanges; the last is the first quiet pass at gap 1; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'pass', out.steps, want.steps, ['step', 'gap', 'comparisons', 'exchanges'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? (out.passes !== out.steps.length ? `passes = ${out.passes} but there are ${out.steps.length} rows` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['exchanges', 'exchanges']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'comb-sort-reference': {
    title: 'a reference sort, a multiset count, the closed shrink sequence and every pass replayed, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'exchanges', 'writes', 'passes', 'gaps']),
  },
};

export const ADAPTERS = {
  'comb-passes': rowsAdapter('one pass per frame: its gap, its comparisons and its exchanges', EVENTS, 'pass'),
};
