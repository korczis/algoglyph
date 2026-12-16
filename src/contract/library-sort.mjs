// The library-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/library-sort/algorithm.rhai. The sorted list is held to the shared sorting properties
// (a reference sort and a multiset count, quicksort's module). Two counts have closed forms and are
// predicted from n alone: the rebalances, ⌊lg(n − 1)⌋ + 1, and the n array writes of the copy back.
// The rest of the work (the probes, the keys shifted towards a gap, the cell each key lands in and
// the auxiliary writes) depends on where the gaps are, which no formula gives; the oracle replays
// the shelf from the documented rules (a shelf of 2n + 2 cells, a rebalance after 1, 2, 4, … keys
// that puts the j-th key in cell 2j + 1, a halving search over the occupied cells that steps over
// gaps, a shift towards the nearest gap on the right, else on the left), written here apart from
// the script, with the shelf held as cells of { key, from } records. That replay is a second
// implementation of the same rules, not a different method, and the module says so. Each row is
// also held to what needs no replay: its key is the input's, its rebalance flag falls on the powers
// of two, and the shelf it leaves reads ascending. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 256;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per insertion. */
export const EVENTS = {
  insertion: { step: 'integer', key: 'integer', cell: 'integer', comparisons: 'integer', moved: 'integer', rebalanced: [true, false] },
};

/** ⌊lg(n − 1)⌋ + 1 rebalances for n ≥ 2 keys (before the keys numbered 1, 2, 4, … from 0), none below. */
export const rebalancesFor = (n) => (n < 2 ? 0 : Math.floor(Math.log2(n - 1)) + 1);

/** True when the insertion of key number i (from 0) follows a rebalance: i is a power of two. */
const spreadsAt = (i) => i >= 1 && (i & (i - 1)) === 0;

/**
 * The shelf replayed from the documented rules: per insertion the cell, the probes, the keys moved
 * and the rebalance flag, the shelf's key order after it, and the auxiliary writes (the occupied
 * cells whose record differs from the one shown before, counted after each rebalance and after
 * each insertion). Nothing below two keys: the script returns its input then.
 */
export function replay(keys) {
  const n = keys.length;
  const rows = [];
  const orders = [];
  if (n < 2) return { n, rows, orders, comparisons: 0, aux: 0, rebalances: 0, writes: 0 };
  const cap = 2 * n + 2;
  let shelf = new Array(cap).fill(null);
  let end = 0;
  let shown = [];
  let aux = 0;
  let rebalances = 0;
  const show = () => {
    for (let c = 0; c < end; c++) if (shelf[c] && (c >= shown.length || shown[c] !== shelf[c].from)) aux++;
    shown = shelf.slice(0, end).map((r) => (r ? r.from : -1));
  };
  for (let i = 0; i < n; i++) {
    const spread = spreadsAt(i);
    if (spread) {
      const held = shelf.filter(Boolean);
      shelf = new Array(cap).fill(null);
      held.forEach((r, j) => { shelf[2 * j + 1] = r; });
      end = 2 * i;
      rebalances++;
      show();
    }
    const x = keys[i];
    // the halving search: the middle cell, or the first occupied cell after it within the range
    let lo = 0;
    let hi = end;
    let probes = 0;
    while (lo < hi) {
      const mid = lo + ((hi - lo) >> 1);
      let p = mid;
      while (p < hi && !shelf[p]) p++;
      if (p === hi) { hi = mid; continue; }
      probes++;
      if (x < shelf[p].key) hi = mid;
      else lo = p + 1;
    }
    const at = lo;
    const rec = { key: x, from: i };
    let cell;
    let moved = 0;
    if (at < cap && !shelf[at]) {
      shelf[at] = rec;
      cell = at;
      end = Math.max(end, at + 1);
    } else {
      let gap = at;
      while (gap < cap && shelf[gap]) gap++;
      if (gap < cap) {
        shelf.splice(gap, 1);
        shelf.splice(at, 0, rec);
        cell = at;
        moved = gap - at;
        end = Math.max(end, gap + 1);
      } else {
        let left = at - 1;
        while (shelf[left]) left--;
        shelf.splice(left, 1);
        shelf.splice(at - 1, 0, rec);
        cell = at - 1;
        moved = at - 1 - left;
      }
    }
    rows.push({ step: i + 1, key: x, cell, comparisons: probes, moved, rebalanced: spread });
    orders.push(shelf.filter(Boolean).map((r) => r.key));
    show();
  }
  return { n, rows, orders, comparisons: rows.reduce((s, r) => s + r.comparisons, 0), aux, rebalances, writes: n };
}

/** What library sort must report for `keys`, predicted without running it. */
export function predict(keys) {
  const r = replay(keys);
  return { n: r.n, rebalances: rebalancesFor(r.n), comparisons: r.comparisons, writes: r.writes, aux_writes: r.aux };
}

export const VALIDATORS = {
  'library-keys-are-integers-256': {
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
  'library-rebalances-are-powers-of-two': {
    title: 'the rebalances are ⌊lg(n − 1)⌋ + 1, one before the keys numbered 1, 2, 4, … (none below two keys)',
    check(input, out) {
      const want = rebalancesFor(input.keys.length);
      return out.rebalances === want ? null : `${out.rebalances} rebalances, ${input.keys.length} keys need ${want}`;
    },
  },
  'library-writes-are-the-copy-back': {
    title: 'the array writes are the n keys copied back from the shelf (none below two keys)',
    check(input, out) {
      const n = input.keys.length;
      const want = n < 2 ? 0 : n;
      return out.writes === want ? null : `${out.writes} writes, the copy back of ${n} keys is ${want}`;
    },
  },
  'library-shelf-replayed': {
    title: 'the probes, the cell and the keys moved of every insertion, and the auxiliary writes, equal a replay of the documented shelf',
    check(input, out) {
      const r = replay(input.keys);
      if (out.comparisons !== r.comparisons) return `${out.comparisons} comparisons, the replayed shelf probes ${r.comparisons} times`;
      if (out.aux_writes !== r.aux) return `${out.aux_writes} auxiliary writes, the replayed shelf changes ${r.aux} cells`;
      const rows = Array.isArray(out.steps) ? out.steps : [];
      for (let k = 0; k < r.rows.length; k++) {
        const got = rows[k];
        const want = r.rows[k];
        if (!got) return `no row ${k + 1}, the replay has ${r.rows.length}`;
        for (const f of ['cell', 'comparisons', 'moved']) if (got[f] !== want[f]) return `row ${k + 1}: ${f} ${got[f]}, the replayed shelf gives ${want[f]}`;
      }
      return null;
    },
  },
  'library-rows-consistent': {
    title: 'one typed row per key when there are two or more, in input order, its rebalance flag on the powers of two, and the shelf after it ascending; the row sums are the totals',
    check(input, out) {
      const keys = input.keys;
      const n = keys.length;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = n < 2 ? 0 : n;
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} insertions`;
      const { orders } = replay(keys);
      let c = 0;
      let spreads = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const bad = eventError(EVENTS, 'insertion', r, `row ${i + 1}`);
        if (bad) return bad;
        if (r.step !== i + 1) return `row ${i + 1}: step ${r.step}, expected ${i + 1}`;
        if (r.key !== keys[i]) return `row ${i + 1}: key ${r.key}, the input has ${keys[i]} at ${i}`;
        if (r.rebalanced !== spreadsAt(i)) return `row ${i + 1}: rebalanced is ${r.rebalanced}, key ${i} ${spreadsAt(i) ? 'follows' : 'does not follow'} a rebalance`;
        if (r.cell < 0 || r.cell >= 2 * n + 2) return `row ${i + 1}: cell ${r.cell} is off the shelf of ${2 * n + 2} cells`;
        const o = orders[i];
        for (let j = 1; j < o.length; j++) if (o[j - 1] > o[j]) return `after row ${i + 1} the shelf reads ${o[j - 1]} before ${o[j]}`;
        c += r.comparisons;
        if (r.rebalanced) spreads++;
      }
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (spreads !== out.rebalances) return `rows show ${spreads} rebalances, the total says ${out.rebalances}`;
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

const COUNTS = ['rebalances', 'comparisons', 'writes', 'aux_writes'];
const reference = (keys) => [...keys].sort((x, y) => x - y);

export const ORACLES = {
  'library-sort-reference': {
    title: 'a reference sort, a multiset count, the rebalance and copy-back closed forms, and a replay of the documented shelf, written apart from the package',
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
  'library-shelf-rows': {
    title: 'one insertion per frame: the key, the shelf cell it landed in, the probes of its search, the keys it shifted and whether the shelf was rebalanced before it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'insertion', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, key: s.key, cell: s.cell, comparisons: s.comparisons, moved: s.moved, rebalanced: s.rebalanced };
      });
    },
  },
};
