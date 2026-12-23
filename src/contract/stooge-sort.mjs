// The stooge-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/stooge-sort/algorithm.rhai. The sorted list is held to the shared sorting properties
// (a reference sort and a multiset count, quicksort's module); the comparisons and the depth to the
// recurrences C(n) = 1 + 3·C(n − ⌊n/3⌋) and D(n) = 1 + D(n − ⌊n/3⌋), computed from n alone; the swaps
// to the inversions of the input, counted by halving the list; and the swap rows to a reference stooge
// sort written here as plain recursion, apart from the script's explicit stack. Discovered by
// src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 32;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per swap. */
export const EVENTS = { swap: { call_no: 'integer', lo: 'integer', hi: 'integer', depth: 'integer', low: 'integer', high: 'integer' } };

/** The calls (one comparison each) stooge sort makes on n keys: 0 below 2, 1 for 2, 1 + 3·C(n − ⌊n/3⌋) from 3. */
export function stoogeCalls(n) {
  if (n < 2) return 0;
  if (n < 3) return 1;
  return 1 + 3 * stoogeCalls(n - Math.floor(n / 3));
}

/** The depth of the deepest call on n keys (the first call is at depth 0). */
export function stoogeDepth(n) {
  return n < 3 ? 0 : 1 + stoogeDepth(n - Math.floor(n / 3));
}

/** The inversions of `keys` (pairs i < j with keys[i] > keys[j]), counted by halving the list. */
export function inversions(keys) {
  if (keys.length < 2) return 0;
  const mid = keys.length >> 1;
  const left = keys.slice(0, mid);
  const right = keys.slice(mid);
  let count = inversions(left) + inversions(right);
  const l = [...left].sort((x, y) => x - y);
  const r = [...right].sort((x, y) => x - y);
  for (let i = 0, j = 0; i < l.length; i++) {
    while (j < r.length && r[j] < l[i]) j++;
    count += j;
  }
  return count;
}

/** A reference stooge sort of `keys` as plain recursion: the sorted list, the calls, the deepest call and one row per swap. */
export function reference(keys) {
  const a = [...keys];
  const rows = [];
  let calls = 0;
  let deepest = 0;
  const stooge = (lo, hi, depth) => {
    calls++;
    deepest = Math.max(deepest, depth);
    if (a[lo] > a[hi]) {
      [a[lo], a[hi]] = [a[hi], a[lo]];
      rows.push({ call_no: calls, lo, hi, depth, low: a[lo], high: a[hi] });
    }
    if (hi - lo + 1 >= 3) {
      const third = Math.floor((hi - lo + 1) / 3);
      stooge(lo, hi - third, depth + 1);
      stooge(lo + third, hi, depth + 1);
      stooge(lo, hi - third, depth + 1);
    }
  };
  if (a.length >= 2) stooge(0, a.length - 1, 0);
  return { n: a.length, sorted: a, comparisons: calls, swaps: rows.length, writes: 2 * rows.length, max_depth: deepest, rows };
}

export const VALIDATORS = {
  'stooge-keys-integers-32': {
    title: 'keys is a list of at most 32 integers',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every(isInt) ? null : 'every key must be an integer';
    },
  },
};

const OWN = {
  'stooge-comparisons-recurrence': {
    title: 'one comparison per call: C(n) = 1 + 3·C(n − ⌊n/3⌋) comparisons for n ≥ 3 keys, 1 for two, whatever the keys',
    check(input, out) {
      const n = input.keys.length;
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      const want = stoogeCalls(n);
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the recurrence gives C(${n}) = ${want}`;
    },
  },
  'stooge-depth-recurrence': {
    title: 'the deepest call is at depth D(n) = 1 + D(n − ⌊n/3⌋), 0 below three keys',
    check(input, out) {
      const want = stoogeDepth(input.keys.length);
      return out.max_depth === want ? null : `max_depth ${out.max_depth}, the recurrence gives ${want}`;
    },
  },
  'stooge-swaps-remove-inversions': {
    title: 'every swap puts a strictly larger key after a smaller one, so the swaps never outnumber the inversions, counted by halving the list',
    check(input, out) {
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!(isInt(r?.low) && isInt(r?.high) && r.low < r.high)) return `row ${i + 1}: low ${r?.low} is not smaller than high ${r?.high}, so the swap removed no inversion`;
      }
      const inv = inversions(input.keys);
      return isInt(out.swaps) && out.swaps <= inv ? null : `${out.swaps} swaps, the input has only ${inv} inversions`;
    },
  },
  'stooge-swap-rows-replay': {
    title: 'one typed row per swap, equal to the swaps of a reference stooge sort written as plain recursion, and swaps and writes are their count and twice it',
    check(input, out) {
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const ref = reference(input.keys).rows;
      for (let i = 0; i < rows.length; i++) {
        const bad = eventError(EVENTS, 'swap', rows[i], `row ${i + 1}`);
        if (bad) return bad;
      }
      if (rows.length !== ref.length) return `${rows.length} swap rows, the reference makes ${ref.length} swaps`;
      for (let i = 0; i < rows.length; i++) {
        for (const k of Object.keys(EVENTS.swap)) if (rows[i][k] !== ref[i][k]) return `row ${i + 1}: ${k} ${rows[i][k]}, the reference has ${ref[i][k]}`;
      }
      if (out.swaps !== rows.length) return `swaps = ${out.swaps}, there are ${rows.length} rows`;
      if (out.writes !== 2 * rows.length) return `writes = ${out.writes}, ${rows.length} swaps make ${2 * rows.length}`;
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

const ascending = (keys) => [...keys].sort((x, y) => x - y);
const COUNTS = ['comparisons', 'swaps', 'max_depth'];

export const ORACLES = {
  'stooge-sort-reference': {
    title: 'a reference sort, a multiset count, the call and depth recurrences, a divide-and-conquer inversion count and a recursive reference stooge sort, written apart from the package',
    judge: judgeWith(JUDGED),
    caseError(c) {
      const keys = c?.input?.keys;
      if (!Array.isArray(keys) || !keys.every(isInt) || keys.length > MAX_KEYS) return 'the case has no valid keys';
      const sorted = ascending(keys);
      if (JSON.stringify(c.expect?.sorted) !== JSON.stringify(sorted)) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(sorted)}`;
      if (c.expect.comparisons !== undefined && c.expect.comparisons !== stoogeCalls(keys.length)) return `expects ${c.expect.comparisons} comparisons, the recurrence gives ${stoogeCalls(keys.length)}`;
      if (c.expect.max_depth !== undefined && c.expect.max_depth !== stoogeDepth(keys.length)) return `expects max_depth ${c.expect.max_depth}, the recurrence gives ${stoogeDepth(keys.length)}`;
      const ref = reference(keys);
      if (c.expect.swaps !== undefined && c.expect.swaps !== ref.swaps) return `expects ${c.expect.swaps} swaps, the reference stooge sort makes ${ref.swaps}`;
      if (c.expect.swaps !== undefined && c.expect.swaps > inversions(keys)) return `expects ${c.expect.swaps} swaps, more than the ${inversions(keys)} inversions`;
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
  'stooge-swaps': {
    title: 'one swap per frame: the call that made it, its range lo..hi and depth, and the two keys it put in order',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'swap', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, call_no: s.call_no, lo: s.lo, hi: s.hi, depth: s.depth, low: s.low, high: s.high };
      });
    },
  },
};
