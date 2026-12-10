// The quicksort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/quicksort/algorithm.rhai. A reference sort and a multiset count, written apart from
// the package; the partition rows are checked for consistency with the sorted output and the
// documented worst-case bound. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeAsyncWith, judgeWith } from './_judge.mjs';

export const MAX_KEYS = 512;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`. */
export const EVENTS = { partition: { lo: 'integer', hi: 'integer', pivot: 'integer', at: 'integer', comparisons: 'integer', exchanges: 'integer' } };

/** Comparisons of the worst case with the rightmost key as pivot: (n - 1)(n + 4) / 2 (the package's documented bound). */
export const worstComparisons = (n) => (n < 2 ? 0 : ((n - 1) * (n + 4)) / 2);

export const VALIDATORS = {
  'keys-are-integers-512': {
    title: 'keys is a list of at most 512 integers',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every(isInt) ? null : 'every key must be an integer';
    },
  },
};

const reference = (keys) => [...keys].sort((x, y) => x - y);

export const PROPERTIES = {
  'sorted-is-ascending': {
    title: 'the sorted list is ascending',
    check(_input, out) {
      const s = out.sorted;
      if (!Array.isArray(s)) return 'the output has no sorted list';
      for (let i = 1; i < s.length; i++) if (s[i - 1] > s[i]) return `sorted[${i - 1}] = ${s[i - 1]} exceeds sorted[${i}] = ${s[i]}`;
      return null;
    },
  },
  'sorted-is-permutation': {
    title: 'the sorted list holds every key as often as the input does',
    check(input, out) {
      const s = out.sorted;
      if (!Array.isArray(s) || s.length !== input.keys.length) return `sorted has ${s?.length} keys, the input ${input.keys.length}`;
      const count = new Map();
      for (const k of input.keys) count.set(k, (count.get(k) ?? 0) + 1);
      for (const k of s) {
        const left = (count.get(k) ?? 0) - 1;
        if (left < 0) return `key ${k} appears more often in sorted than in the input`;
        count.set(k, left);
      }
      return null;
    },
  },
  'agrees-with-reference-sort': {
    title: 'equal to a reference sort of the input',
    check(input, out) {
      const ref = reference(input.keys);
      const s = out.sorted;
      if (!Array.isArray(s) || s.length !== ref.length) return 'the length differs from the reference sort';
      const at = ref.findIndex((k, i) => k !== s[i]);
      return at < 0 ? null : `sorted[${at}] = ${s[at]}, the reference sort has ${ref[at]}`;
    },
  },
  'partition-rows-consistent': {
    title: 'each row is a typed partition whose pivot sits at its place, and the row sums are the totals',
    check(input, out) {
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const ref = reference(input.keys);
      let c = 0;
      let x = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const bad = eventError(EVENTS, 'partition', r, `row ${i + 1}`);
        if (bad) return bad;
        if (!(r.lo <= r.at && r.at <= r.hi && r.hi < input.keys.length && r.lo >= 0)) return `row ${i + 1}: place ${r.at} is outside ${r.lo}..${r.hi}`;
        if (ref[r.at] !== r.pivot) return `row ${i + 1}: the pivot ${r.pivot} does not belong at ${r.at} (the sorted key there is ${ref[r.at]})`;
        c += r.comparisons;
        x += r.exchanges;
      }
      if (out.partitions !== rows.length) return `partitions = ${out.partitions} but there are ${rows.length} rows`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (x !== out.exchanges) return `rows sum to ${x} exchanges, the total says ${out.exchanges}`;
      return null;
    },
  },
  'comparisons-within-worst-case': {
    title: 'at most (n - 1)(n + 4)/2 comparisons: the rightmost-pivot worst case',
    check(input, out) {
      const most = worstComparisons(input.keys.length);
      return isInt(out.comparisons) && out.comparisons <= most ? null : `${out.comparisons} comparisons exceed the worst case ${most}`;
    },
  },
};

/** counting-sort's request for a list of keys: shifted to start at 0, or null when its range limit (1024) or length limit (4096) does not allow it. */
const countingRequest = (keys) => {
  if (!keys.length) return null;
  const min = Math.min(...keys);
  const range = Math.max(...keys) - min + 1;
  return range > 1024 || keys.length > 4096 ? null : { range, keys: keys.map((k) => k - min) };
};

PROPERTIES['agrees-with-counting-sort'] = {
  title: 'equal to what the counting-sort package returns, called through the same capability runtime (when its key range of 1024 allows)',
  needs: { capability: 'algoglyph.counting-sort', request: (input) => countingRequest(input.keys) },
  check(input, out, ref) {
    const min = Math.min(...input.keys);
    const want = ref.sorted.map((k) => k + min);
    const at = want.findIndex((k, i) => k !== out.sorted?.[i]);
    return at < 0 && out.sorted?.length === want.length ? null : `sorted[${at}] = ${out.sorted?.[at]}, counting-sort says ${want[at]}`;
  },
};

export const ORACLES = {
  'quicksort-reference': {
    title: 'a reference sort, a multiset count and the partition rows, written apart from the package',
    judge: judgeWith(PROPERTIES),
    judgeAsync: judgeAsyncWith(PROPERTIES),
    caseError(c) {
      const keys = c?.input?.keys;
      if (!Array.isArray(keys) || !keys.every(isInt) || keys.length > MAX_KEYS) return 'the case has no valid keys';
      const ref = reference(keys);
      if (JSON.stringify(c.expect?.sorted) !== JSON.stringify(ref)) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(ref)}`;
      if (c.expect.comparisons !== undefined && c.expect.comparisons > worstComparisons(keys.length)) return `expects ${c.expect.comparisons} comparisons, over the worst case ${worstComparisons(keys.length)}`;
      return null;
    },
    matchesCase(c, out) {
      if (JSON.stringify(out.sorted) !== JSON.stringify(c.expect.sorted)) return `sorted ${JSON.stringify(out.sorted)}, expected ${JSON.stringify(c.expect.sorted)}`;
      if (c.expect.comparisons !== undefined && out.comparisons !== c.expect.comparisons) return `${out.comparisons} comparisons, expected ${c.expect.comparisons}`;
      return null;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, sorted: [...c.expect.sorted, 0] } }; },
  },
};

export const ADAPTERS = {
  'partition-rows': {
    title: 'one partition per frame: the subarray lo..hi, its pivot, the place it ends, and the work it took',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'partition', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, lo: s.lo, hi: s.hi, pivot: s.pivot, at: s.at, comparisons: s.comparisons, exchanges: s.exchanges };
      });
    },
  },
};
