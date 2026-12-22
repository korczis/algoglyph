// The heapsort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/heapsort/algorithm.rhai. The sorted list is held to the shared sorting properties (a
// reference sort and a multiset count, quicksort's module); the heap the construction leaves is
// checked for the heap property and for holding the input's keys; each removal row is replayed
// against the reference sort (the i-th removal takes the i-th largest key); and the counts are held
// to a reference heapsort written here with 0-based indices and a recursive sift, apart from the
// script, and to the documented bounds. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 512;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per removal of the maximum. */
export const EVENTS = { removal: { removed: 'integer', heap_size: 'integer', comparisons: 'integer', exchanges: 'integer' } };

/** ⌊lg n⌋ for n ≥ 1, 0 below. */
export const floorLg = (n) => (n < 2 ? 0 : 31 - Math.clz32(n));

/** The documented worst case of the whole sort: 2n⌊lg n⌋ comparisons. */
export const worstComparisons = (n) => 2 * n * floorLg(n);

/** The bottom-up construction's bound: 2n − 2ν(n) − e₂(n) comparisons (ν the 1-bits, e₂ the trailing zero bits). */
export function buildBound(n) {
  if (n < 2) return 0;
  let ones = 0;
  for (let v = n; v; v >>>= 1) ones += v & 1;
  const zeros = 31 - Math.clz32(n & -n);
  return 2 * n - 2 * ones - zeros;
}

/** Sift the key at 0-based `i` down a heap of the first `size` keys of `a`, tallying into `t`. */
function sift(a, i, size, t) {
  const left = 2 * i + 1;
  if (left >= size) return;
  let child = left;
  if (left + 1 < size) {
    t.comparisons++;
    if (a[left + 1] > a[left]) child = left + 1;
  }
  t.comparisons++;
  if (a[child] <= a[i]) return;
  [a[i], a[child]] = [a[child], a[i]];
  t.exchanges++;
  sift(a, child, size, t);
}

/**
 * A reference heapsort of `keys`: the heap after the construction, the sorted list, the work of the
 * construction and of the whole sort, and one row per removal. Comparisons count two children
 * against each other and a parent against its larger child; an exchange is two array writes.
 */
export function reference(keys) {
  const a = [...keys];
  const n = a.length;
  const build = { comparisons: 0, exchanges: 0 };
  for (let i = Math.floor(n / 2) - 1; i >= 0; i--) sift(a, i, n, build);
  const heap = [...a];
  const rows = [];
  let comparisons = build.comparisons;
  let exchanges = build.exchanges;
  for (let size = n - 1; size >= 1; size--) {
    const removed = a[0];
    [a[0], a[size]] = [a[size], a[0]];
    const t = { comparisons: 0, exchanges: 1 };
    sift(a, 0, size, t);
    comparisons += t.comparisons;
    exchanges += t.exchanges;
    rows.push({ removed, heap_size: size, comparisons: t.comparisons, exchanges: t.exchanges });
  }
  return { n, heap, sorted: a, comparisons, exchanges, writes: 2 * exchanges,
    build_comparisons: build.comparisons, build_exchanges: build.exchanges, rows };
}

/** The keys in ascending order, by the platform's sort. */
const ascending = (keys) => [...keys].sort((x, y) => x - y);
const sameKeys = (a, b) => Array.isArray(a) && a.length === b.length && JSON.stringify(ascending(a)) === JSON.stringify(ascending(b));

export const VALIDATORS = {
  'heapsort-keys-integers-512': {
    title: 'keys is a list of at most 512 integers',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every(isInt) ? null : 'every key must be an integer';
    },
  },
};

const COUNTS = ['comparisons', 'exchanges', 'build_comparisons', 'build_exchanges'];

const OWN = {
  'heap-is-max-heap': {
    title: 'the heap after the construction holds the input\'s keys, every parent at least as large as its children',
    check(input, out) {
      const h = out.heap;
      if (!sameKeys(h, input.keys)) return 'heap does not hold exactly the input\'s keys';
      for (let i = 1; i < h.length; i++) {
        const p = (i - 1) >> 1;
        if (h[p] < h[i]) return `heap[${p}] = ${h[p]} is smaller than its child heap[${i}] = ${h[i]}`;
      }
      return null;
    },
  },
  'heap-removals-replay': {
    title: 'one typed row per removal, the i-th taking the i-th largest key from a heap of n − i keys, and the rows with the construction sum to the totals',
    check(input, out) {
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const n = input.keys.length;
      const want = Math.max(0, n - 1);
      if (rows.length !== want) return `${rows.length} rows, ${n} keys need ${want} removals`;
      const ref = ascending(input.keys);
      let c = out.build_comparisons;
      let x = out.build_exchanges;
      if (!isInt(c) || !isInt(x)) return 'the construction counts are not integers';
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const at = i + 1;
        const bad = eventError(EVENTS, 'removal', r, `row ${at}`);
        if (bad) return bad;
        if (r.removed !== ref[n - at]) return `row ${at}: removed ${r.removed}, the ${at}-th largest key is ${ref[n - at]}`;
        if (r.heap_size !== n - at) return `row ${at}: heap size ${r.heap_size}, expected ${n - at}`;
        if (r.exchanges < 1) return `row ${at}: ${r.exchanges} exchanges, the root exchange alone is one`;
        if (r.comparisons < 0 || r.comparisons > 2 * floorLg(n - at)) return `row ${at}: ${r.comparisons} comparisons, a sink in a heap of ${n - at} keys makes at most ${2 * floorLg(n - at)}`;
        c += r.comparisons;
        x += r.exchanges;
      }
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (c !== out.comparisons) return `the construction and the rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (x !== out.exchanges) return `the construction and the rows sum to ${x} exchanges, the total says ${out.exchanges}`;
      return null;
    },
  },
  'heap-work-matches-reference': {
    title: 'the comparisons and exchanges, of the construction and in all, equal those of a reference heapsort written apart from the package',
    check(input, out) {
      const ref = reference(input.keys);
      for (const k of COUNTS) if (out[k] !== ref[k]) return `${out[k]} ${k.replace('_', ' ')}, the reference heapsort makes ${ref[k]}`;
      return null;
    },
  },
  'heap-within-bounds': {
    title: 'at most 2n⌊lg n⌋ comparisons in all, and at most 2n − 2ν(n) − e₂(n) in the construction',
    check(input, out) {
      const n = input.keys.length;
      if (!isInt(out.comparisons) || out.comparisons > worstComparisons(n)) return `${out.comparisons} comparisons exceed 2n⌊lg n⌋ = ${worstComparisons(n)}`;
      if (!isInt(out.build_comparisons) || out.build_comparisons > buildBound(n)) return `${out.build_comparisons} construction comparisons exceed 2n − 2ν(n) − e₂(n) = ${buildBound(n)}`;
      return null;
    },
  },
  'heap-writes-twice-exchanges': {
    title: 'every exchange is two array writes, and there is no other write',
    check(_input, out) {
      return isInt(out.writes) && out.writes === 2 * out.exchanges ? null : `${out.writes} writes, ${out.exchanges} exchanges make ${2 * out.exchanges}`;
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

export const ORACLES = {
  'heapsort-reference': {
    title: 'a reference sort, a multiset count, the heap property, the removals replayed and a reference heapsort with 0-based indices, written apart from the package',
    judge: judgeWith(JUDGED),
    caseError(c) {
      const keys = c?.input?.keys;
      if (!Array.isArray(keys) || !keys.every(isInt) || keys.length > MAX_KEYS) return 'the case has no valid keys';
      const sorted = ascending(keys);
      if (JSON.stringify(c.expect?.sorted) !== JSON.stringify(sorted)) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(sorted)}`;
      const ref = reference(keys);
      for (const k of COUNTS) if (c.expect[k] !== undefined && c.expect[k] !== ref[k]) return `expects ${c.expect[k]} ${k}, the reference heapsort makes ${ref[k]}`;
      if (c.expect.heap !== undefined && JSON.stringify(c.expect.heap) !== JSON.stringify(ref.heap)) return `expects heap ${JSON.stringify(c.expect.heap)}, the reference construction gives ${JSON.stringify(ref.heap)}`;
      return null;
    },
    matchesCase(c, out) {
      if (JSON.stringify(out.sorted) !== JSON.stringify(c.expect.sorted)) return `sorted ${JSON.stringify(out.sorted)}, expected ${JSON.stringify(c.expect.sorted)}`;
      if (c.expect.heap !== undefined && JSON.stringify(out.heap) !== JSON.stringify(c.expect.heap)) return `heap ${JSON.stringify(out.heap)}, expected ${JSON.stringify(c.expect.heap)}`;
      for (const k of COUNTS) if (c.expect[k] !== undefined && out[k] !== c.expect[k]) return `${out[k]} ${k}, expected ${c.expect[k]}`;
      return null;
    },
    // the same planted contradiction as quicksort's: a key appended to the expected sorted list
    contradict: QUICKSORT['quicksort-reference'].contradict,
  },
};

export const ADAPTERS = {
  'heap-removals': {
    title: 'one removal per frame: the maximum taken off the root, the heap size left, and the comparisons and exchanges its sink took',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'removal', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, removed: s.removed, heap_size: s.heap_size, comparisons: s.comparisons, exchanges: s.exchanges };
      });
    },
  },
};
