// The binary-insertion-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/binary-insertion-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties (a reference sort and a multiset count, quicksort's module); the work the script
// reports is held to exact predictions computed here by other methods: the shifts are the
// inversions counted by a merge sort, the slot of each key is its rank (the earlier keys not
// greater than it, counted one by one), the probes are those a halving search over i slots needs
// to end at that rank (no key is compared), and the writes are the inversions plus the keys with a
// larger key before them. Each insertion row is replayed against the input. Discovered by
// src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 256;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per insertion. */
export const EVENTS = { insertion: { step: 'integer', key: 'integer', slot: 'integer', comparisons: 'integer', shifts: 'integer' } };

/** The inversions of `keys` (pairs i < j with keys[i] > keys[j]), counted by a bottom-up merge sort. */
export function inversions(keys) {
  const a = [...keys];
  const tmp = new Array(a.length);
  let count = 0;
  for (let width = 1; width < a.length; width *= 2) {
    for (let lo = 0; lo < a.length - width; lo += 2 * width) {
      const mid = lo + width;
      const hi = Math.min(lo + 2 * width, a.length);
      let i = lo;
      let j = mid;
      let k = lo;
      while (i < mid && j < hi) {
        if (a[i] <= a[j]) tmp[k++] = a[i++];
        else { count += mid - i; tmp[k++] = a[j++]; }
      }
      while (i < mid) tmp[k++] = a[i++];
      while (j < hi) tmp[k++] = a[j++];
      for (let t = lo; t < hi; t++) a[t] = tmp[t];
    }
  }
  return count;
}

/**
 * The probes of a halving search over `size` slots that ends at slot `rank`: the middle slot of the
 * open range is probed, and the range keeps the half that holds `rank`. Only positions are
 * compared, never keys.
 */
export function probes(size, rank) {
  let lo = 0;
  let hi = size;
  let c = 0;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    c++;
    if (rank <= mid) hi = mid;
    else lo = mid + 1;
  }
  return c;
}

/** The rank of keys[i] among the keys before it: how many of them are not greater, counted one by one. */
const rankOf = (keys, i) => {
  let r = 0;
  for (let j = 0; j < i; j++) if (keys[j] <= keys[i]) r++;
  return r;
};

/**
 * What binary insertion sort must report for `keys`, predicted without running it: each key past
 * the first lands at its rank among the earlier keys, after the equal ones; the search to that
 * slot costs probes(i, rank); the keys it passes are the earlier keys greater than it; a key moves
 * (one more write) exactly when some earlier key is greater.
 */
export function predict(keys) {
  const n = keys.length;
  let comparisons = 0;
  let moved = 0;
  for (let i = 1; i < n; i++) {
    const r = rankOf(keys, i);
    comparisons += probes(i, r);
    if (r < i) moved++;
  }
  const shifts = inversions(keys);
  return { n, comparisons, shifts, writes: shifts + moved };
}

export const VALIDATORS = {
  'binary-insertion-keys-are-integers-256': {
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
  'binary-insertion-shifts-equal-inversions': {
    title: 'the shifts equal the inversions of the input, counted by a merge sort',
    check(input, out) {
      const want = inversions(input.keys);
      return out.shifts === want ? null : `${out.shifts} shifts, the input has ${want} inversions`;
    },
  },
  'binary-insertion-comparisons-are-probes': {
    title: 'the comparisons are the probes of a halving search over i slots ending at each key\'s rank, summed over the insertions',
    check(input, out) {
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the searches to the ranks need ${want}`;
    },
  },
  'binary-insertion-writes-equal-inversions-plus-moved': {
    title: 'the array writes are the inversions plus one drop for every key with a larger key before it',
    check(input, out) {
      const want = predict(input.keys).writes;
      return out.writes === want ? null : `${out.writes} writes, the inversions and the moved keys give ${want}`;
    },
  },
  'binary-insertion-rows-consistent': {
    title: 'one typed row per key past the first, in order, each replayed against the input: the key, its slot at its rank, the probes to it and the keys it passed; the row sums are the totals',
    check(input, out) {
      const keys = input.keys;
      const n = keys.length;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = Math.max(0, n - 1);
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} insertions`;
      let c = 0;
      let s = 0;
      for (let k = 0; k < rows.length; k++) {
        const r = rows[k];
        const i = k + 1;
        const bad = eventError(EVENTS, 'insertion', r, `row ${i}`);
        if (bad) return bad;
        if (r.step !== i) return `row ${i}: step ${r.step}, expected ${i}`;
        if (r.key !== keys[i]) return `row ${i}: key ${r.key}, the input has ${keys[i]} at ${i}`;
        const rank = rankOf(keys, i);
        if (r.slot !== rank) return `row ${i}: slot ${r.slot}, ${rank} earlier keys are not greater than ${keys[i]}`;
        if (r.shifts !== i - rank) return `row ${i}: ${r.shifts} shifts, ${i - rank} earlier keys are greater`;
        const p = probes(i, rank);
        if (r.comparisons !== p) return `row ${i}: ${r.comparisons} comparisons, a search over ${i} slots to slot ${rank} probes ${p} times`;
        c += r.comparisons;
        s += r.shifts;
      }
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (s !== out.shifts) return `rows sum to ${s} shifts, the total says ${out.shifts}`;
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

const COUNTS = ['comparisons', 'shifts', 'writes'];
const reference = (keys) => [...keys].sort((x, y) => x - y);

export const ORACLES = {
  'binary-insertion-sort-reference': {
    title: 'a reference sort, a multiset count, a merge-sort inversion count, the searches to each rank and the rows replayed, written apart from the package',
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
  'binary-insertion-rows': {
    title: 'one insertion per frame: the key, the slot its binary search found, the probes and the keys it shifted',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'insertion', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, key: s.key, slot: s.slot, comparisons: s.comparisons, shifts: s.shifts };
      });
    },
  },
};
