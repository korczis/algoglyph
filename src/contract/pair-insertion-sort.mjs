// The pair-insertion-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/pair-insertion-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties (a reference sort and a multiset count, quicksort's module); the work the script
// reports is held to exact predictions computed here by counting, never by inserting: for the pair
// at index i the sorted prefix is the input's first i keys, the larger key passes the prefix keys
// greater than it (g), the smaller one the prefix keys greater than it and not greater than the
// larger (h), each pass stops at a key unless it ran out of keys, and the writes are the passes plus
// the two drops; an odd last key is counted the same way alone. Each row is replayed against the
// input. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 256;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per pair, and one for an odd last key. */
export const EVENTS = {
  insertion: { step: 'integer', at: 'integer', big: 'integer', small: 'integer', comparisons: 'integer', writes: 'integer', single: [true, false] },
};

/** How many of the first `i` keys are greater than `x` (and at most `top`, when given), counted one by one. */
const greater = (keys, i, x, top = Infinity) => {
  let c = 0;
  for (let j = 0; j < i; j++) if (keys[j] > x && keys[j] <= top) c++;
  return c;
};

/**
 * The insertions pair insertion sort must make on `keys`, predicted by counting. The first key is
 * the sorted prefix; pairs start at indices 1, 3, 5, …; when n is even the last key goes in alone.
 */
export function insertions(keys) {
  const n = keys.length;
  const rows = [];
  if (n < 2) return rows;
  let i = 1;
  for (; i + 1 < n; i += 2) {
    const big = Math.max(keys[i], keys[i + 1]);
    const small = Math.min(keys[i], keys[i + 1]);
    const g = greater(keys, i, big);
    const h = greater(keys, i, small, big);
    const comparisons = 1 + g + (g < i ? 1 : 0) + h + (g + h < i ? 1 : 0);
    rows.push({ step: rows.length + 1, at: i, big, small, comparisons, writes: g + h + 2, single: false });
  }
  if (i < n) {
    const last = keys[i];
    const c = greater(keys, i, last);
    rows.push({ step: rows.length + 1, at: i, big: last, small: last, comparisons: c + (c < i ? 1 : 0), writes: c + (c > 0 ? 1 : 0), single: true });
  }
  return rows;
}

/** What pair insertion sort must report for `keys`, predicted without running it. */
export function predict(keys) {
  const rows = insertions(keys);
  return {
    n: keys.length,
    pairs: rows.filter((r) => !r.single).length,
    comparisons: rows.reduce((s, r) => s + r.comparisons, 0),
    writes: rows.reduce((s, r) => s + r.writes, 0),
  };
}

export const VALIDATORS = {
  'pair-insertion-keys-are-integers-256': {
    title: 'keys is a list of at most 256 integers',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every(isInt) ? null : 'every key must be an integer';
    },
  },
};

const OWN = {
  'pair-insertion-pairs-are-half': {
    title: 'the pairs are ⌊(n − 1)/2⌋: every key after the first goes in with its neighbour, but an odd last one',
    check(input, out) {
      const n = input.keys.length;
      const want = n >= 2 ? Math.floor((n - 1) / 2) : 0;
      return out.pairs === want ? null : `${out.pairs} pairs, ${n} keys make ${want}`;
    },
  },
  'pair-insertion-comparisons-predicted': {
    title: 'the comparisons are one per pair, plus each key\'s passes over the larger prefix keys, plus one stop per pass that did not run out of keys',
    check(input, out) {
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, counting the prefix keys each key passes predicts ${want}`;
    },
  },
  'pair-insertion-writes-predicted': {
    title: 'the array writes are the shifts (the prefix keys each key passes) plus two drops per pair and one for an odd last key that moved',
    check(input, out) {
      const want = predict(input.keys).writes;
      return out.writes === want ? null : `${out.writes} writes, counting the passes and the drops predicts ${want}`;
    },
  },
  'pair-insertion-rows-consistent': {
    title: 'one typed row per pair and one for an odd last key, in order, each replayed against the input: where it starts, its larger and smaller key, its comparisons and writes; the row sums are the totals',
    check(input, out) {
      const keys = input.keys;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = insertions(keys);
      if (rows.length !== want.length) return `${rows.length} rows, the input needs ${want.length} insertions`;
      let c = 0;
      let w = 0;
      for (let k = 0; k < rows.length; k++) {
        const r = rows[k];
        const p = want[k];
        const bad = eventError(EVENTS, 'insertion', r, `row ${k + 1}`);
        if (bad) return bad;
        for (const f of ['step', 'at', 'single', 'big', 'small', 'comparisons', 'writes']) {
          if (r[f] !== p[f]) return `row ${k + 1}: ${f} ${r[f]}, the input predicts ${p[f]}`;
        }
        c += r.comparisons;
        w += r.writes;
      }
      if (out.n !== keys.length) return `n = ${out.n}, the input has ${keys.length} keys`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (w !== out.writes) return `rows sum to ${w} writes, the total says ${out.writes}`;
      const pairs = rows.filter((r) => !r.single).length;
      if (pairs !== out.pairs) return `${pairs} pair rows, the total says ${out.pairs} pairs`;
      return null;
    },
  },
};

export const PROPERTIES = OWN;

/** The table this oracle judges with: the shared sorting properties and its own. */
const JUDGED = {
  'sorted-is-ascending': SORTING['sorted-is-ascending'],
  'sorted-is-permutation': SORTING['sorted-is-permutation'],
  'agrees-with-reference-sort': SORTING['agrees-with-reference-sort'],
  ...OWN,
};

const COUNTS = ['pairs', 'comparisons', 'writes'];
const reference = (keys) => [...keys].sort((x, y) => x - y);

export const ORACLES = {
  'pair-insertion-sort-reference': {
    title: 'a reference sort, a multiset count, the prefix keys each key passes counted one by one and the rows replayed, written apart from the package',
    judge: judgeWith(JUDGED),
    caseError(c) {
      const keys = c?.input?.keys;
      if (!Array.isArray(keys) || !keys.every(isInt) || keys.length > MAX_KEYS) return 'the case has no valid keys';
      const ref = reference(keys);
      if (JSON.stringify(c.expect?.sorted) !== JSON.stringify(ref)) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(ref)}`;
      const p = predict(keys);
      for (const k of COUNTS) if (c.expect[k] !== undefined && c.expect[k] !== p[k]) return `expects ${c.expect[k]} ${k}, the prediction is ${p[k]}`;
      return null;
    },
    matchesCase(c, out) {
      if (JSON.stringify(out.sorted) !== JSON.stringify(c.expect.sorted)) return `sorted ${JSON.stringify(out.sorted)}, expected ${JSON.stringify(c.expect.sorted)}`;
      for (const k of COUNTS) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${out[k]} ${k}, expected ${c.expect[k]}`;
      return null;
    },
    // the same planted contradiction as quicksort's: a key appended to the expected sorted list
    contradict: QUICKSORT['quicksort-reference'].contradict,
  },
};

export const ADAPTERS = {
  'pair-insertion-rows': {
    title: 'one insertion per frame: a pair (its larger and smaller key) or the odd last key, where it starts, its comparisons and writes',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'insertion', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, at: s.at, big: s.big, small: s.small, comparisons: s.comparisons, writes: s.writes, single: s.single };
      });
    },
  },
};
