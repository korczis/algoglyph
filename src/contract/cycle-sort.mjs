// The cycle-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/cycle-sort/algorithm.rhai. The sorted list is held to the shared sorting properties.
// The writes follow from the input alone: every key is written once, straight to its final place,
// and a place that already holds its final key is never written, so the writes are the positions
// where the input differs from a reference sort. Each start position is replayed on a copy of the
// input (a key's place is its start plus the smaller keys after it, moved past equal keys already
// placed) to count its comparisons and writes. Discovered by src/contract/modules.generated.mjs.
import { judgeWith } from './_judge.mjs';
import { SORTED, caseChecks, countProperty, keysValidator, reference, rowsAdapter, rowsError, sumError } from './_elementary-sorts.mjs';

export const MAX_KEYS = 256;

/** The declared types of the events the package emits in `steps`: one per start position but the last. */
export const EVENTS = { start: { step: 'integer', start: 'integer', key: 'integer', writes: 'integer', comparisons: 'integer' } };

/** The positions where `keys` differs from its reference sort: the writes cycle sort must make. */
export const misplaced = (keys) => { const ref = reference(keys); return keys.filter((k, i) => k !== ref[i]).length; };

/** What cycle sort must report for `keys`, rows included, by replaying each start position. */
export function predict(keys) {
  const n = keys.length;
  const a = [...keys];
  const steps = [];
  for (let s = 0; s + 1 < n; s++) {
    let c = 0;
    let w = 0;
    let item = a[s];
    const held = item;
    // the place of `item`: s plus the keys after s that are smaller, then past equal keys already there
    const place = () => {
      c += n - 1 - s;
      return s + a.slice(s + 1).filter((k) => k < item).length;
    };
    let p = place();
    if (p !== s) {
      // the first key of a cycle is moved past equal keys before it is written, always once
      for (;;) { c++; if (a[p] !== item) break; p++; }
      [a[p], item] = [item, a[p]];
      w++;
      while (p !== s) {
        p = place();
        while (p !== s) { c++; if (a[p] !== item) break; p++; }
        [a[p], item] = [item, a[p]];
        w++;
      }
    }
    steps.push({ step: s + 1, start: s, key: held, writes: w, comparisons: c });
  }
  return {
    n, cycles: steps.filter((r) => r.writes > 0).length, writes: steps.reduce((t, r) => t + r.writes, 0),
    comparisons: steps.reduce((t, r) => t + r.comparisons, 0), steps,
  };
}

export const VALIDATORS = { 'cycle-keys-are-integers-256': keysValidator(MAX_KEYS) };

const OWN = {
  'cycle-writes-are-misplaced-positions': {
    title: 'the array writes are the positions where the input differs from a reference sort: each key is written once, to its final place',
    check(input, out) {
      const want = misplaced(input.keys);
      return out.writes === want ? null : `${out.writes} writes, ${want} positions differ from a reference sort`;
    },
  },
  'cycle-comparisons-at-least-all-pairs': {
    title: 'the comparisons are at least n(n - 1)/2, the counting scans alone, and equal what the replayed starts compare',
    check(input, out) {
      const n = input.keys.length;
      if (out.comparisons < (n * (n - 1)) / 2) return `${out.comparisons} comparisons, the counting scans alone make n(n - 1)/2 = ${(n * (n - 1)) / 2}`;
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the replayed starts make ${want}`;
    },
  },
  'cycle-cycles-replay': countProperty('the cycles are the start positions whose key was not already in place when reached', 'cycles', predict),
  'cycle-rows-consistent': {
    title: 'one typed row per start position but the last, each replayed on the input: the key it held, the writes of its cycle and its comparisons; the rows sum to the totals',
    check(input, out) {
      const want = predict(input.keys);
      return rowsError(EVENTS, 'start', out.steps, want.steps, ['step', 'start', 'key', 'writes', 'comparisons'])
        ?? (out.n !== want.n ? `n = ${out.n}, the input has ${want.n} keys` : null)
        ?? sumError(out.steps, out, [['comparisons', 'comparisons'], ['writes', 'writes']]);
    },
  },
};

export const PROPERTIES = OWN;

export const ORACLES = {
  'cycle-sort-reference': {
    title: 'a reference sort, a multiset count, the writes from the misplaced positions and every start replayed, written apart from the package',
    judge: judgeWith({ ...SORTED, ...OWN }),
    ...caseChecks(MAX_KEYS, predict, ['comparisons', 'writes', 'cycles']),
  },
};

export const ADAPTERS = {
  'cycle-starts': rowsAdapter('one start position per frame: the key it held, the writes of its cycle and its comparisons', EVENTS, 'start'),
};
