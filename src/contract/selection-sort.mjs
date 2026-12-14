// The selection-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/selection-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties (a reference sort and a multiset count, quicksort's module); the work the script
// reports is held to exact predictions computed here by other methods: the comparisons from the
// closed form n(n - 1)/2, the exchanges by placing the reference sort's keys one position at a
// time from an index of where each key value sits, never scanning for a minimum. Each pass row is
// replayed against the input. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 256;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per pass. */
export const EVENTS = {
  pass: { step: 'integer', position: 'integer', min: 'integer', key: 'integer', comparisons: 'integer', exchanged: [true, false] },
};

const reference = (keys) => [...keys].sort((x, y) => x - y);

/**
 * What selection sort must report for `keys`, predicted without running it. Position i is filled
 * with the reference sort's key ref[i]; it costs an exchange exactly when the key sitting there is
 * not ref[i] (a tie keeps the key in place), and the exchange takes ref[i] from the leftmost
 * position after i that holds that value, read from an index of positions by value; the displaced
 * key moves to that position. The scans always compare every pair once.
 */
export function predict(keys) {
  const n = keys.length;
  const ref = reference(keys);
  const a = [...keys];
  const where = new Map();
  a.forEach((k, i) => { if (!where.has(k)) where.set(k, []); where.get(k).push(i); });
  let exchanges = 0;
  for (let i = 0; i < n - 1; i++) {
    const here = a[i];
    const want = ref[i];
    // every position before i is filled, so i is the smallest position left in its key's list
    where.get(here).shift();
    if (here === want) continue;
    const from = where.get(want).shift();
    const list = where.get(here);
    let at = 0;
    while (at < list.length && list[at] < from) at++;
    list.splice(at, 0, from);
    a[from] = here;
    a[i] = want;
    exchanges++;
  }
  return { n, comparisons: (n * (n - 1)) / 2, exchanges, writes: 2 * exchanges };
}

export const VALIDATORS = {
  'selection-keys-are-integers-256': {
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
  'comparisons-are-all-pairs': {
    title: 'the comparisons are n(n - 1)/2 on every input: each scan compares every key after its position once',
    check(input, out) {
      const n = input.keys.length;
      const want = (n * (n - 1)) / 2;
      return out.comparisons === want ? null : `${out.comparisons} comparisons, n(n - 1)/2 is ${want} for ${n} keys`;
    },
  },
  'exchanges-equal-misplaced-positions': {
    title: 'the exchanges equal the positions that do not already hold their reference-sorted key when filled, the leftmost tied minimum kept in place',
    check(input, out) {
      const want = predict(input.keys).exchanges;
      return out.exchanges === want ? null : `${out.exchanges} exchanges, placing the reference sort predicts ${want}`;
    },
  },
  'writes-are-two-per-exchange': {
    title: 'the array writes are two per exchange, and so at most 2(n - 1)',
    check(input, out) {
      const want = predict(input.keys).writes;
      return out.writes === want ? null : `${out.writes} writes, the predicted exchanges give ${want}`;
    },
  },
  'selection-rows-consistent': {
    title: 'one typed row per position but the last, in order, each replayed against the input: the leftmost minimum of the rest, its scan and its exchange; the row sums are the totals',
    check(input, out) {
      const a = [...input.keys];
      const n = a.length;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = Math.max(0, n - 1);
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} passes`;
      let c = 0;
      let x = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const bad = eventError(EVENTS, 'pass', r, `row ${i + 1}`);
        if (bad) return bad;
        if (r.step !== i + 1) return `row ${i + 1}: step ${r.step}, expected ${i + 1}`;
        if (r.position !== i) return `row ${i + 1}: position ${r.position}, the pass fills ${i}`;
        const smallest = Math.min(...a.slice(i));
        const at = a.indexOf(smallest, i);
        if (r.key !== smallest) return `row ${i + 1}: key ${r.key}, the smallest key left is ${smallest}`;
        if (r.min !== at) return `row ${i + 1}: minimum at ${r.min}, the leftmost ${smallest} left is at ${at}`;
        if (r.comparisons !== n - 1 - i) return `row ${i + 1}: ${r.comparisons} comparisons, the scan of ${n - 1 - i} keys needs ${n - 1 - i}`;
        if (r.exchanged !== (at !== i)) return `row ${i + 1}: exchanged is ${r.exchanged}, the minimum is ${at === i ? '' : 'not '}already in place`;
        [a[i], a[at]] = [a[at], a[i]];
        c += r.comparisons;
        if (r.exchanged) x++;
      }
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (x !== out.exchanges) return `rows show ${x} exchanges, the total says ${out.exchanges}`;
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

const COUNTS = ['comparisons', 'exchanges', 'writes'];

export const ORACLES = {
  'selection-sort-reference': {
    title: 'a reference sort, a multiset count, the exchanges by placing the reference sort and the rows replayed, written apart from the package',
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
  'selection-rows': {
    title: 'one pass per frame: the position it fills, the minimum it selected, its scan and whether it exchanged',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'pass', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, position: s.position, min: s.min, key: s.key, comparisons: s.comparisons, exchanged: s.exchanged };
      });
    },
  },
};
