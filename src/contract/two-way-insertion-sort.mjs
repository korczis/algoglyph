// The two-way-insertion-sort entries of the contract registries (ADR 0032): the independent judge
// of algorithms/two-way-insertion-sort/algorithm.rhai. The sorted list is held to the shared
// sorting properties (a reference sort and a multiset count, quicksort's module); the work the
// script reports is held to exact predictions computed here from ranks alone: the rank of each key
// (the earlier keys not greater than it, counted one by one) is its slot in the block, the probes
// are those a halving search over i slots needs to end at that rank (no key is compared), the side
// that opens is the shorter one (left exactly when rank < i - rank), and the auxiliary writes are
// the cells that change, one per shifted key and one per new key. Each insertion row is replayed
// against the input. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 256;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per insertion. */
export const EVENTS = {
  insertion: { step: 'integer', key: 'integer', slot: 'integer', comparisons: 'integer', side: ['left', 'right'], shifted: 'integer' },
};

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
export const rankOf = (keys, i) => {
  let r = 0;
  for (let j = 0; j < i; j++) if (keys[j] <= keys[i]) r++;
  return r;
};

/**
 * One insertion as the ranks predict it: the i keys before keys[i] form the block, keys[i] goes in
 * at slot `rank`, the left side (rank keys) opens when it is strictly the shorter, else the right
 * side (i - rank keys).
 */
export function insertion(keys, i) {
  const rank = rankOf(keys, i);
  const left = rank < i - rank;
  return { step: i, key: keys[i], slot: rank, comparisons: probes(i, rank), side: left ? 'left' : 'right', shifted: left ? rank : i - rank };
}

/** What two-way insertion sort must report for `keys`, predicted without running it. */
export function predict(keys) {
  const n = keys.length;
  let comparisons = 0;
  let leftShifts = 0;
  let rightShifts = 0;
  for (let i = 1; i < n; i++) {
    const r = insertion(keys, i);
    comparisons += r.comparisons;
    if (r.side === 'left') leftShifts += r.shifted;
    else rightShifts += r.shifted;
  }
  const big = n >= 2;
  return {
    n,
    comparisons,
    left_shifts: leftShifts,
    right_shifts: rightShifts,
    writes: big ? n : 0,
    aux_writes: big ? n + leftShifts + rightShifts : 0,
  };
}

export const VALIDATORS = {
  'two-way-keys-are-integers-256': {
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
  'two-way-comparisons-are-probes': {
    title: 'the comparisons are the probes of a halving search over i slots ending at each key\'s rank, summed over the insertions',
    check(input, out) {
      const want = predict(input.keys).comparisons;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, the searches to the ranks need ${want}`;
    },
  },
  'two-way-shifts-take-the-shorter-side': {
    title: 'each insertion shifts the shorter side of the block (the left only when it is strictly shorter): the left and right shifts are predicted from the ranks',
    check(input, out) {
      const p = predict(input.keys);
      if (out.left_shifts !== p.left_shifts) return `${out.left_shifts} left shifts, the shorter sides give ${p.left_shifts}`;
      return out.right_shifts === p.right_shifts ? null : `${out.right_shifts} right shifts, the shorter sides give ${p.right_shifts}`;
    },
  },
  'two-way-aux-writes-are-changed-cells': {
    title: 'the auxiliary writes are the cells that change: the first key, then each new key and every key it shifted, n + all shifts',
    check(input, out) {
      const n = input.keys.length;
      const want = n >= 2 ? n + out.left_shifts + out.right_shifts : 0;
      return out.aux_writes === want ? null : `${out.aux_writes} auxiliary writes, n plus the reported shifts is ${want}`;
    },
  },
  'two-way-writes-are-the-copy-back': {
    title: 'the array writes are the copy back of the block: n, or none below two keys',
    check(input, out) {
      const n = input.keys.length;
      const want = n >= 2 ? n : 0;
      return out.writes === want ? null : `${out.writes} writes, the copy back of ${n} keys is ${want}`;
    },
  },
  'two-way-rows-consistent': {
    title: 'one typed row per key past the first, in order, each replayed against the input: the key, its slot at its rank, the probes to it, the shorter side and its shifts; the row sums are the totals',
    check(input, out) {
      const keys = input.keys;
      const n = keys.length;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = Math.max(0, n - 1);
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} insertions`;
      let c = 0;
      let left = 0;
      let right = 0;
      for (let k = 0; k < rows.length; k++) {
        const r = rows[k];
        const i = k + 1;
        const bad = eventError(EVENTS, 'insertion', r, `row ${i}`);
        if (bad) return bad;
        const p = insertion(keys, i);
        if (r.step !== i) return `row ${i}: step ${r.step}, expected ${i}`;
        if (r.key !== p.key) return `row ${i}: key ${r.key}, the input has ${p.key} at ${i}`;
        if (r.slot !== p.slot) return `row ${i}: slot ${r.slot}, ${p.slot} earlier keys are not greater than ${p.key}`;
        if (r.comparisons !== p.comparisons) return `row ${i}: ${r.comparisons} comparisons, a search over ${i} slots to slot ${p.slot} probes ${p.comparisons} times`;
        if (r.side !== p.side) return `row ${i}: side ${r.side}, the ${p.side} side is the one to open (${p.slot} keys left of the slot, ${i - p.slot} right)`;
        if (r.shifted !== p.shifted) return `row ${i}: ${r.shifted} shifted, the ${p.side} side holds ${p.shifted}`;
        c += r.comparisons;
        if (r.side === 'left') left += r.shifted;
        else right += r.shifted;
      }
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (left !== out.left_shifts) return `rows sum to ${left} left shifts, the total says ${out.left_shifts}`;
      if (right !== out.right_shifts) return `rows sum to ${right} right shifts, the total says ${out.right_shifts}`;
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

const COUNTS = ['comparisons', 'left_shifts', 'right_shifts', 'writes', 'aux_writes'];
const reference = (keys) => [...keys].sort((x, y) => x - y);

export const ORACLES = {
  'two-way-insertion-sort-reference': {
    title: 'a reference sort, a multiset count, the ranks of the keys (slot, probes, shorter side) and the rows replayed, written apart from the package',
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
  'two-way-rows': {
    title: 'one insertion per frame: the key, its slot in the block, the probes, the side that opened and the keys it shifted',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'insertion', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, key: s.key, slot: s.slot, comparisons: s.comparisons, side: s.side, shifted: s.shifted };
      });
    },
  },
};
