// The cartesian-tree-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/cartesian-tree-sort/algorithm.rhai. The sorted list is held to the shared sorting
// properties (a reference sort and a multiset count, quicksort's module). The work is held to
// predictions made apart from the script: the Cartesian tree is built here by recursive splits at
// the first smallest key of each range (the script builds it in one pass with a stack), and the
// stack's comparisons follow in closed form from the keys, (n - R) + (n - 1 - M), R the keys not
// greater than any later key, M the keys after the first smaller than every earlier one. Each
// output row must take a queued node of the smallest queued key, and the queue must grow by the
// node's children. The heap's own comparisons and the queue's cell writes have no closed form:
// they are predicted by a second binary heap written here from the package's documented rules (the
// smaller child, the right one only when strictly smaller; a swap only when strictly smaller), an
// honest re-simulation of the same data structure, not a different method. Discovered by
// src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 512;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per key written. */
export const EVENTS = { output: { step: 'integer', node: 'integer', key: 'integer', queue: 'integer', comparisons: 'integer' } };

/**
 * The Cartesian tree of `keys` by recursive splits: the first smallest key of a range is its root,
 * the range before it the left subtree and the range after it the right. Returns the root and each
 * node's parent and children (-1 for none); nodes are input positions.
 */
export function cartesianTree(keys) {
  const n = keys.length;
  const parent = new Array(n).fill(-1);
  const children = Array.from({ length: n }, () => []);
  const split = (lo, hi, up) => {
    if (lo >= hi) return -1;
    let m = lo;
    for (let i = lo + 1; i < hi; i++) if (keys[i] < keys[m]) m = i;
    parent[m] = up;
    const l = split(lo, m, m);
    const r = split(m + 1, hi, m);
    if (l >= 0) children[m].push(l);
    if (r >= 0) children[m].push(r);
    return m;
  };
  const root = split(0, n, -1);
  return { root, parent, children };
}

/** The stack's comparisons in closed form: (n - R) + (n - 1 - M); none below two keys. */
export function buildComparisons(keys) {
  const n = keys.length;
  if (n < 2) return 0;
  let r = 0;
  let suffixMin = Infinity;
  for (let i = n - 1; i >= 0; i--) {
    if (keys[i] <= suffixMin) r++;
    suffixMin = Math.min(suffixMin, keys[i]);
  }
  let m = 0;
  for (let i = 1, prefixMin = keys[0]; i < n; i++) {
    if (keys[i] < prefixMin) m++;
    prefixMin = Math.min(prefixMin, keys[i]);
  }
  return (n - r) + (n - 1 - m);
}

/**
 * The output phase re-simulated with the package's documented heap: per step the node written,
 * the heap comparisons and the queue size after; and the queue's cell writes, a cell counted when
 * the node in it differs from the step before.
 */
export function heapReplay(keys) {
  const n = keys.length;
  if (n < 2) return { rows: [], aux: 0 };
  const { root, children } = cartesianTree(keys);
  const less = (a, b) => keys[a] < keys[b];
  const heap = [root];
  let shown = [];
  let aux = 0;
  const rows = [];
  for (let k = 0; k < n; k++) {
    let c = 0;
    const m = heap[0];
    const tail = heap.pop();
    if (heap.length) {
      heap[0] = tail;
      for (let i = 0; ;) {
        const l = 2 * i + 1;
        if (l >= heap.length) break;
        let pick = l;
        if (l + 1 < heap.length) { c++; if (less(heap[l + 1], heap[l])) pick = l + 1; }
        c++;
        if (!less(heap[pick], heap[i])) break;
        [heap[i], heap[pick]] = [heap[pick], heap[i]];
        i = pick;
      }
    }
    for (const child of children[m]) {
      heap.push(child);
      for (let i = heap.length - 1; i > 0;) {
        const p = (i - 1) >> 1;
        c++;
        if (!less(heap[i], heap[p])) break;
        [heap[i], heap[p]] = [heap[p], heap[i]];
        i = p;
      }
    }
    heap.forEach((v, i) => { if (i >= shown.length || shown[i] !== v) aux++; });
    shown = [...heap];
    rows.push({ node: m, comparisons: c, queue: heap.length });
  }
  return { rows, aux };
}

/** What Cartesian tree sort must report for `keys`, predicted without running it. */
export function predict(keys) {
  const n = keys.length;
  if (n < 2) return { n, comparisons: 0, widest_queue: 0, writes: 0, aux_writes: 0 };
  const { rows, aux } = heapReplay(keys);
  return {
    n,
    comparisons: buildComparisons(keys) + rows.reduce((s, r) => s + r.comparisons, 0),
    widest_queue: Math.max(...rows.map((r) => r.queue)),
    writes: n,
    aux_writes: n + aux,
  };
}

export const VALIDATORS = {
  'cartesian-keys-are-integers-512': {
    title: 'keys is a list of at most 512 integers',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every(isInt) ? null : 'every key must be an integer';
    },
  },
};

const rowsOf = (out) => (Array.isArray(out.steps) ? out.steps : null);

const OWN = {
  'cartesian-build-comparisons-closed-form': {
    title: 'the comparisons outside the output rows are the stack\'s, (n - R) + (n - 1 - M) from the keys alone',
    check(input, out) {
      const rows = rowsOf(out);
      if (!rows) return 'the output has no steps to separate the stack\'s comparisons from the queue\'s';
      const heap = rows.reduce((s, r) => s + (isInt(r?.comparisons) ? r.comparisons : 0), 0);
      const want = buildComparisons(input.keys);
      const got = out.comparisons - heap;
      return got === want ? null : `${got} comparisons outside the rows, the stack makes ${want}`;
    },
  },
  'cartesian-queue-follows-tree': {
    title: 'each step writes a queued node (the root, or a child of a node already written) whose key is the smallest queued, and the queue grows by its children; the widest queue is the largest',
    check(input, out) {
      const keys = input.keys;
      const n = keys.length;
      const rows = rowsOf(out);
      if (!rows) return 'the output has no steps';
      if (n < 2) return out.widest_queue === 0 ? null : `widest_queue ${out.widest_queue}, no queue is used below two keys`;
      const { root, children } = cartesianTree(keys);
      const queued = new Set([root]);
      let widest = 0;
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        if (!queued.has(r?.node)) return `row ${i + 1}: node ${r?.node} is not in the queue`;
        const least = Math.min(...[...queued].map((q) => keys[q]));
        if (keys[r.node] !== least) return `row ${i + 1}: node ${r.node} has key ${keys[r.node]}, the smallest queued key is ${least}`;
        queued.delete(r.node);
        for (const c of children[r.node]) queued.add(c);
        if (r.queue !== queued.size) return `row ${i + 1}: the queue holds ${r.queue}, the tree leaves ${queued.size} queued`;
        widest = Math.max(widest, queued.size);
      }
      return out.widest_queue === widest ? null : `widest_queue ${out.widest_queue}, the rows' largest queue is ${widest}`;
    },
  },
  'cartesian-heap-replayed': {
    title: 'each step\'s heap comparisons and the queue\'s cell writes equal a second binary heap run on the same tree by the documented rules',
    check(input, out) {
      const keys = input.keys;
      const rows = rowsOf(out);
      if (!rows) return 'the output has no steps';
      const { rows: want, aux } = heapReplay(keys);
      for (let i = 0; i < Math.min(rows.length, want.length); i++) {
        if (rows[i]?.comparisons !== want[i].comparisons) return `row ${i + 1}: ${rows[i]?.comparisons} heap comparisons, the second heap makes ${want[i].comparisons}`;
      }
      const wantAux = keys.length < 2 ? 0 : keys.length + aux;
      return out.aux_writes === wantAux ? null : `${out.aux_writes} auxiliary writes, the nodes and the second heap's changed cells give ${wantAux}`;
    },
  },
  'cartesian-writes-are-output': {
    title: 'n array writes, one per key written out, from two keys on; none below',
    check(input, out) {
      const want = input.keys.length < 2 ? 0 : input.keys.length;
      return out.writes === want ? null : `${out.writes} writes, the output is ${want}`;
    },
  },
  'cartesian-rows-consistent': {
    title: 'one typed row per key written from two keys on, numbered in order, every node written once with its own key',
    check(input, out) {
      const keys = input.keys;
      const n = keys.length;
      const rows = rowsOf(out);
      if (!rows) return 'the output has no steps';
      const want = n < 2 ? 0 : n;
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} steps`;
      const seen = new Set();
      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const bad = eventError(EVENTS, 'output', r, `row ${i + 1}`);
        if (bad) return bad;
        if (r.step !== i + 1) return `row ${i + 1}: step ${r.step}, expected ${i + 1}`;
        if (r.node < 0 || r.node >= n || seen.has(r.node)) return `row ${i + 1}: node ${r.node} is not a node left to write`;
        seen.add(r.node);
        if (r.key !== keys[r.node]) return `row ${i + 1}: key ${r.key}, node ${r.node} holds ${keys[r.node]}`;
      }
      return out.n === n ? null : `n = ${out.n}, the input has ${n} keys`;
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

const COUNTS = ['comparisons', 'widest_queue', 'writes', 'aux_writes'];
const reference = (keys) => [...keys].sort((x, y) => x - y);

export const ORACLES = {
  'cartesian-tree-sort-reference': {
    title: 'a reference sort, a multiset count, the tree by recursive splits, the stack\'s comparisons in closed form, a second heap and the rows replayed, written apart from the package',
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
  'cartesian-output-rows': {
    title: 'one key written per frame: the node the queue gave up, its key, the queue size after its children joined and the heap comparisons of the step',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'output', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, node: s.node, key: s.key, queue: s.queue, comparisons: s.comparisons };
      });
    },
  },
};
