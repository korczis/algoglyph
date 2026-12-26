// The sort-tapestry entries of the contract registries (ADR 0032): the independent judge of
// algorithms/sort-tapestry/algorithm.rhai. The keys are held to the platform's sort, the exchanges of
// neighbours to a count of inversions, and the other costs to the methods written again over a counting
// array, by recursion where the package keeps a stack. It never calls the package's check(). Discovered
// by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';
import { once } from './_graph-search.mjs';

/** The most keys the package accepts (meta().params). */
const MOST = 192;
const text = (v) => JSON.stringify(v);

/** An array that counts: less(i, j) compares the keys at two places, swap exchanges them. */
function counted(keys) {
  const a = [...keys], cost = { comparisons: 0, writes: 0 };
  return {
    a, cost,
    more: (i, j) => { cost.comparisons++; return a[i] > a[j]; },
    swap: (i, j) => { [a[i], a[j]] = [a[j], a[i]]; cost.writes += 2; },
  };
}

/** The pairs that stand the wrong way round. */
export const inversions = (keys) => keys.reduce((sum, x, i) => sum + keys.slice(i + 1).filter((y) => y < x).length, 0);

const bubble = ({ a, more, swap }) => {
  for (let end = a.length - 1, moved = true; end > 0 && moved; end--) {
    moved = false;
    for (let j = 0; j < end; j++) if (more(j, j + 1)) { swap(j, j + 1); moved = true; }
  }
};
const cocktail = ({ a, more, swap }) => {
  for (let lo = 0, hi = a.length - 1, moved = true; moved && lo < hi; lo++) {
    moved = false;
    for (let j = lo; j < hi; j++) if (more(j, j + 1)) { swap(j, j + 1); moved = true; }
    for (let j = --hi; j > lo; j--) if (more(j - 1, j)) { swap(j - 1, j); moved = true; }
  }
};
const gapped = (gaps) => ({ a, more, swap }) => {
  for (const gap of gaps.filter((g) => g < a.length)) for (let i = gap; i < a.length; i++) {
    for (let j = i; j >= gap && more(j - gap, j); j -= gap) swap(j - gap, j);
  }
};
const selection = ({ a, more, swap }) => {
  for (let i = 0; i + 1 < a.length; i++) {
    let least = i;
    for (let j = i + 1; j < a.length; j++) if (more(least, j)) least = j;
    if (least !== i) swap(i, least);
  }
};
const comb = ({ a, more, swap }) => {
  for (let gap = a.length, done = false; !done;) {
    gap = Math.max(1, Math.floor(gap / 1.3));
    done = gap === 1;
    for (let i = 0; i + gap < a.length; i++) if (more(i, i + gap)) { swap(i, i + gap); done = false; }
  }
};
const quick = ({ a, more, swap }) => {
  const part = (lo, hi) => {
    if (lo >= hi) return;
    let edge = lo;
    for (let j = lo; j < hi; j++) if (more(hi, j)) { if (edge !== j) swap(edge, j); edge++; }
    if (edge !== hi) swap(edge, hi);
    part(lo, edge - 1);
    part(edge + 1, hi);
  };
  part(0, a.length - 1);
};
const heap = ({ a, more, swap }) => {
  const sink = (root, end) => {
    const kids = [2 * root + 1, 2 * root + 2].filter((k) => k <= end);
    const top = kids.reduce((best, k) => (more(k, best) ? k : best), root);
    if (top !== root) { swap(root, top); sink(top, end); }
  };
  for (let s = Math.floor(a.length / 2) - 1; s >= 0; s--) sink(s, a.length - 1);
  for (let end = a.length - 1; end > 0; end--) { swap(0, end); sink(0, end - 1); }
};

/** Bottom-up merging: runs of doubled width; a key copied out counts one write, a last run alone is left. */
function merged(keys) {
  const cost = { comparisons: 0, writes: 0 };
  let runs = keys.map((k) => [k]);
  while (runs.length > 1) {
    runs = Array.from({ length: Math.ceil(runs.length / 2) }, (_, i) => {
      const [x, y] = [[...runs[2 * i]], [...(runs[2 * i + 1] ?? [])]], out = [];
      if (!y.length) return x;
      while (x.length && y.length) { cost.comparisons++; out.push(y[0] < x[0] ? y.shift() : x.shift()); }
      out.push(...x, ...y);
      cost.writes += out.length;
      return out;
    });
  }
  return cost;
}

/** One pass of n writes for every base-4 digit of the largest key, and nothing compared. */
const spread = (keys) => ({ comparisons: 0, writes: keys.length * (Math.max(0, ...keys) ? Math.max(0, ...keys).toString(4).length : 0) });

const inPlace = (sort) => (keys) => { const c = counted(keys); sort(c); return c.cost; };
const METHODS = {
  bubble: inPlace(bubble), cocktail: inPlace(cocktail), insertion: inPlace(gapped([1])), selection: inPlace(selection),
  shell: inPlace(gapped([701, 301, 132, 57, 23, 10, 4, 1])), comb: inPlace(comb), quick: inPlace(quick), heap: inPlace(heap),
  merge: merged, radix: spread,
};

/** What every method costs on the keys, in the order the tapestry lists them. */
export const costs = once(({ keys }) => Object.entries(METHODS).map(([algorithm, cost]) => ({ algorithm, ...cost(keys) })));

function requestError(input) {
  const keys = input?.keys;
  if (!Array.isArray(keys) || keys.length > MOST) return `keys must be a list of at most ${MOST} integers`;
  const bad = keys.findIndex((k) => !Number.isSafeInteger(k) || k < 0);
  return bad < 0 ? null : `key ${bad + 1} is ${text(keys[bad])}, not an integer from 0 up`;
}

export const VALIDATORS = {
  'keys-from-zero-up': { title: 'at most 192 integer keys, none negative, since radix sort reads their digits', check: (input) => requestError(input) },
};

const ordered = (keys) => [...keys].sort((x, y) => x - y);

export const PROPERTIES = {
  'rows-hold-the-sorted-keys': {
    title: 'every method leaves the keys of the input in ascending order, and the methods stand in the order of the tapestry',
    check(input, out) {
      const want = text(ordered(input.keys)), names = Object.keys(METHODS);
      if (out.n !== input.keys.length) return `n is ${out.n}, not ${input.keys.length}`;
      if (text(out.algorithms?.map((r) => r.algorithm)) !== text(names)) return `the rows are ${text(out.algorithms?.map((r) => r.algorithm))}, not ${text(names)}`;
      const off = out.algorithms.find((r) => text(r.sorted) !== want);
      return off ? `${off.algorithm} leaves ${text(off.sorted)}, not ${want}` : null;
    },
  },
  'neighbour-exchanges-count-inversions': {
    title: 'the methods that exchange only neighbours write twice for every pair that stood the wrong way round',
    check(input, out) {
      const want = 2 * inversions(input.keys);
      const off = out.algorithms?.find((r) => ['bubble', 'cocktail', 'insertion'].includes(r.algorithm) && r.writes !== want);
      return off ? `${off.algorithm} reports ${off.writes} writes, the inversions of the input make ${want}` : null;
    },
  },
  'costs-recounted-per-method': {
    title: 'the comparisons and writes of every method are those of the method written again',
    check(input, out) {
      const rows = new Map(out.algorithms?.map((r) => [r.algorithm, r]));
      const off = costs(input).find((c) => ['comparisons', 'writes'].some((k) => rows.get(c.algorithm)?.[k] !== c[k]));
      if (!off) return null;
      const got = rows.get(off.algorithm);
      return `${off.algorithm} reports ${got?.comparisons} comparisons and ${got?.writes} writes, recounted ${off.comparisons} and ${off.writes}`;
    },
  },
};

export const expected = (input) => ({ sorted: ordered(input.keys), costs: costs(input).map((c) => [c.comparisons, c.writes]) });

const EVENTS = { method: { algorithm: Object.keys(METHODS), comparisons: 'integer', writes: 'integer' } };

export const ORACLES = {
  'sort-tapestry-reference': {
    title: 'the platform sort, a count of inversions and the methods written again over a counting array, apart from the package',
    judge: judgeWith(PROPERTIES),
    caseError(c) {
      const refused = requestError(c?.input);
      if (refused) return `the case is no valid request: ${refused}`;
      const want = expected(c.input);
      const off = Object.keys(want).find((k) => text(c.expect?.[k]) !== text(want[k]));
      return off ? `expects ${off} ${text(c.expect?.[off])}, recounted ${text(want[off])}` : null;
    },
    matchesCase(c, out) {
      const got = out.algorithms.map((r) => [r.comparisons, r.writes]);
      if (text(got) !== text(c.expect.costs)) return `the costs are ${text(got)}, expected ${text(c.expect.costs)}`;
      const off = out.algorithms.find((r) => text(r.sorted) !== text(c.expect.sorted));
      return off ? `${off.algorithm} leaves ${text(off.sorted)}, expected ${text(c.expect.sorted)}` : null;
    },
    contradict: (c) => ({ ...c, expect: { ...c.expect, costs: c.expect.costs.map(([x, y]) => [x + 1, y]) } }),
  },
};

export const ADAPTERS = {
  'sorts-side-by-side': {
    title: 'one method per frame on the same keys: its comparisons and its writes',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'method', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        const step = i + 1;
        return { step, algorithm: s.algorithm, comparisons: s.comparisons, writes: s.writes };
      });
    },
  },
};
