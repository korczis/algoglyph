// The counting-sort (key-indexed counting) entries of the contract registries (ADR 0032): the
// independent judge of algorithms/counting-sort/algorithm.rhai. The sorted list is held to the
// shared sorting properties (a reference sort and a multiset count, quicksort's module); the count
// table to a tally of the input, the start positions to its prefix sums, and every placement row to
// the slot a stable comparison sort of (key, input position) pairs gives that key: a method that
// never counts. The work is held to the documented closed form: no comparison, n writes each way.
// Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 4096;
export const MAX_RANGE = 1024;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `placed`: one per key of the input. */
export const EVENTS = { placement: { from: 'integer', key: 'integer', to: 'integer' } };

/** How often each key 0..range − 1 occurs in `keys`. */
export const tally = (keys, range) => {
  const t = new Array(range).fill(0);
  for (const k of keys) t[k]++;
  return t;
};

/** Where each key's run starts in the result: the prefix sums of the tally. */
export const prefix = (counts) => {
  const out = [];
  let s = 0;
  for (const c of counts) { out.push(s); s += c; }
  return out;
};

/**
 * The slot each input position must reach in a stable sort, from a comparison sort of the pairs
 * (key, input position): position i goes where its pair ranks. No count is taken.
 */
export function stableSlots(keys) {
  const order = keys.map((k, i) => [k, i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
  const slot = new Array(keys.length);
  order.forEach(([, i], rank) => { slot[i] = rank; });
  return slot;
}

export const VALIDATORS = {
  'counting-sort-keys-in-range': {
    title: 'range is an integer from 1 to 1024 and keys a list of at most 4096 integers, each in 0 to range − 1',
    check(input) {
      const r = input?.range;
      if (!isInt(r) || r < 1 || r > MAX_RANGE) return `range must be an integer from 1 to ${MAX_RANGE}`;
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every((k) => isInt(k) && k >= 0 && k < r) ? null : `every key must be an integer from 0 to ${r - 1}`;
    },
  },
};

const OWN = {
  'counting-sort-counts-tally': {
    title: 'the count table has one entry per key value and each is how often that key occurs in the input',
    check(input, out) {
      const want = tally(input.keys, input.range);
      const c = out.counts;
      if (!Array.isArray(c) || c.length !== want.length) return `counts has ${c?.length} entries, the range is ${want.length}`;
      const at = want.findIndex((v, i) => v !== c[i]);
      return at < 0 ? null : `counts[${at}] = ${c[at]}, key ${at} occurs ${want[at]} times`;
    },
  },
  'counting-sort-starts-prefix-sums': {
    title: 'each key\'s start position is the number of smaller keys in the input',
    check(input, out) {
      const want = prefix(tally(input.keys, input.range));
      const s = out.starts;
      if (!Array.isArray(s) || s.length !== want.length) return `starts has ${s?.length} entries, the range is ${want.length}`;
      const at = want.findIndex((v, i) => v !== s[i]);
      return at < 0 ? null : `starts[${at}] = ${s[at]}, ${want[at]} keys are smaller than ${at}`;
    },
  },
  'counting-sort-placements-stable': {
    title: 'one typed row per input key, in input order, each sending its key to the slot a stable sort gives it, and the result holds the key there',
    check(input, out) {
      const rows = out.placed;
      const keys = input.keys;
      if (!Array.isArray(rows)) return 'the output has no placements';
      if (rows.length !== keys.length) return `${rows.length} rows, the input has ${keys.length} keys`;
      const slot = stableSlots(keys);
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const bad = eventError(EVENTS, 'placement', r, `row ${i + 1}`);
        if (bad) return bad;
        if (r.from !== i) return `row ${i + 1}: from ${r.from}, the rows follow the input, expected ${i}`;
        if (r.key !== keys[i]) return `row ${i + 1}: key ${r.key}, the input has ${keys[i]} at ${i}`;
        if (r.to !== slot[i]) return `row ${i + 1}: key ${r.key} sent to ${r.to}, a stable sort puts it at ${slot[i]}`;
        if (out.sorted?.[r.to] !== r.key) return `row ${i + 1}: the result holds ${out.sorted?.[r.to]} at ${r.to}, not ${r.key}`;
      }
      return null;
    },
  },
  'counting-sort-work-closed-form': {
    title: 'no comparison, n auxiliary writes and n array writes for n keys, whatever their order',
    check(input, out) {
      const n = input.keys.length;
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (out.comparisons !== 0) return `${out.comparisons} comparisons, key-indexed counting compares no keys`;
      if (out.aux_writes !== n) return `${out.aux_writes} auxiliary writes, one per key is ${n}`;
      if (out.array_writes !== n) return `${out.array_writes} array writes, one per key is ${n}`;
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
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export const ORACLES = {
  'counting-sort-reference': {
    title: 'a reference sort, a multiset count, a tally and its prefix sums, and the slots of a stable comparison sort, written apart from the package',
    judge: judgeWith(JUDGED),
    caseError(c) {
      if (VALIDATORS['counting-sort-keys-in-range'].check(c?.input)) return 'the case has no valid range and keys';
      const { keys, range } = c.input;
      if (!same(c.expect?.sorted, ascending(keys))) return `expects sorted ${JSON.stringify(c.expect?.sorted)}, a reference sort gives ${JSON.stringify(ascending(keys))}`;
      if (c.expect.counts !== undefined && !same(c.expect.counts, tally(keys, range))) return `expects counts ${JSON.stringify(c.expect.counts)}, a tally gives ${JSON.stringify(tally(keys, range))}`;
      if (c.expect.starts !== undefined && !same(c.expect.starts, prefix(tally(keys, range)))) return `expects starts ${JSON.stringify(c.expect.starts)}, the prefix sums are ${JSON.stringify(prefix(tally(keys, range)))}`;
      if (c.expect.slots !== undefined && !same(c.expect.slots, stableSlots(keys))) return `expects slots ${JSON.stringify(c.expect.slots)}, a stable sort gives ${JSON.stringify(stableSlots(keys))}`;
      return null;
    },
    matchesCase(c, out) {
      if (!same(out.sorted, c.expect.sorted)) return `sorted ${JSON.stringify(out.sorted)}, expected ${JSON.stringify(c.expect.sorted)}`;
      if (c.expect.counts !== undefined && !same(out.counts, c.expect.counts)) return `counts ${JSON.stringify(out.counts)}, expected ${JSON.stringify(c.expect.counts)}`;
      if (c.expect.starts !== undefined && !same(out.starts, c.expect.starts)) return `starts ${JSON.stringify(out.starts)}, expected ${JSON.stringify(c.expect.starts)}`;
      if (c.expect.slots !== undefined && !same((out.placed ?? []).map((p) => p.to), c.expect.slots)) return `slots ${JSON.stringify((out.placed ?? []).map((p) => p.to))}, expected ${JSON.stringify(c.expect.slots)}`;
      return null;
    },
    // the same planted contradiction as quicksort's: a key appended to the expected sorted list
    contradict: QUICKSORT['quicksort-reference'].contradict,
  },
};

export const ADAPTERS = {
  'counting-sort-placements': {
    title: 'one placement per frame: the input position, its key and the slot of the auxiliary row it is written to',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'placement', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: i + 1, from: s.from, key: s.key, to: s.to };
      });
    },
  },
};
