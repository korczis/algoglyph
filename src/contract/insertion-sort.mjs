// The insertion-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/insertion-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties (a reference sort and a multiset count, quicksort's module); the work the script
// reports is held to exact predictions computed here by other methods: the inversions counted by
// a merge sort, the comparisons from the inversions and the strict prefix minima, the writes from
// the inversions and the keys with a larger key before them. Each insertion row is replayed
// against the input. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 256;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per insertion. */
export const EVENTS = { insertion: { step: 'integer', key: 'integer', comparisons: 'integer', shifts: 'integer', slot: 'integer' } };

/** The inversions of `keys` (pairs i < j with keys[i] > keys[j]), counted by a merge sort. */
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
 * What insertion sort must report for `keys`, predicted without running it. A key that is smaller
 * than every key before it slides to slot 0 and makes no stopping comparison; every other key past
 * the first makes one. A key moves (one extra write) exactly when a larger key comes before it.
 */
export function predict(keys) {
  const n = keys.length;
  const inv = inversions(keys);
  let minima = 0;
  let moved = 0;
  for (let i = 1, lo = keys[0], hi = keys[0]; i < n; i++) {
    if (keys[i] < lo) { minima++; lo = keys[i]; }
    if (keys[i] < hi) moved++;
    else hi = keys[i];
  }
  return { n, shifts: inv, comparisons: n < 2 ? 0 : inv + (n - 1) - minima, writes: inv + moved };
}

export const VALIDATORS = {
  'keys-are-integers-256': {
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
  'shifts-equal-inversions': {
    title: 'the shifts equal the inversions of the input, counted by a merge sort',
    check(input, out) {
      const want = inversions(input.keys);
      return out.shifts === want ? null : `${out.shifts} shifts, the input has ${want} inversions`;
    },
  },
  'comparisons-equal-inversions-plus-stops': {
    title: 'the comparisons equal the inversions plus one stop for every key past the first that is not smaller than all keys before it',
    check(input, out) {
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the inversions and the prefix minima predict ${want}`;
    },
  },
  'writes-equal-shifts-plus-moved': {
    title: 'the array writes equal the inversions plus the keys that have a larger key before them',
    check(input, out) {
      const want = predict(input.keys).writes;
      return out.writes === want ? null : `${out.writes} writes, the inversions and the moved keys predict ${want}`;
    },
  },
  'insertion-rows-consistent': {
    title: 'one typed row per key past the first, in order, each replayed against the input, and the row sums are the totals',
    check(input, out) {
      const keys = input.keys;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = Math.max(0, keys.length - 1);
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} insertions`;
      let c = 0;
      let s = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const at = i + 1;
        const bad = eventError(EVENTS, 'insertion', r, `row ${at}`);
        if (bad) return bad;
        if (r.step !== at) return `row ${at}: step ${r.step}, expected ${at}`;
        if (r.key !== keys[at]) return `row ${at}: key ${r.key}, the input has ${keys[at]} there`;
        let larger = 0;
        for (let j = 0; j < at; j++) if (keys[j] > keys[at]) larger++;
        if (r.shifts !== larger) return `row ${at}: ${r.shifts} shifts, ${larger} keys before it are larger`;
        if (r.slot !== at - larger) return `row ${at}: slot ${r.slot}, the key belongs at ${at - larger}`;
        const comparisons = larger + (at - larger > 0 ? 1 : 0);
        if (r.comparisons !== comparisons) return `row ${at}: ${r.comparisons} comparisons, the slide needs ${comparisons}`;
        c += r.comparisons;
        s += r.shifts;
      }
      if (out.n !== keys.length) return `n = ${out.n}, the input has ${keys.length} keys`;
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

const reference = (keys) => [...keys].sort((x, y) => x - y);
const COUNTS = ['shifts', 'comparisons', 'writes'];

export const ORACLES = {
  'insertion-sort-reference': {
    title: 'a reference sort, a multiset count, the inversions by merge sort and the rows replayed, written apart from the package',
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
  'insertion-rows': {
    title: 'one insertion per frame: the key, the comparisons and shifts it took, and the slot it dropped into',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'insertion', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, key: s.key, comparisons: s.comparisons, shifts: s.shifts, slot: s.slot };
      });
    },
  },
};
