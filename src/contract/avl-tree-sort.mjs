// The avl-tree-sort entries of the contract registries (ADR 0032): the independent judge of
// algorithms/avl-tree-sort/algorithm.rhai. The sorted list is held to the shared sorting properties
// (a reference sort and a multiset count, quicksort's module); the work the script reports is held
// to a second AVL tree written here apart from the script: linked node objects instead of the
// script's arrays indexed by position, a balance factor read after each recursive insertion, and
// the textbook choice between a single and a double rotation made by comparing the new key with
// the child's key (the script compares the grandchildren's heights; after an insertion the two
// rules pick the same rotation). It predicts every insertion's comparisons, rotations and the
// height after it; the height is also held to the AVL bound H(n) from the fewest-node recurrence
// N(h) = N(h - 1) + N(h - 2) + 1, and the writes to the walk and the nodes. Each insertion row is
// replayed against the input. Discovered by src/contract/modules.generated.mjs.
import { eventError, judgeWith } from './_judge.mjs';
import { ORACLES as QUICKSORT, PROPERTIES as SORTING } from './quicksort.mjs';

export const MAX_KEYS = 512;
const isInt = (v) => typeof v === 'number' && Number.isInteger(v);

/** The declared types of the events the package emits in `steps`: one per insertion. */
export const EVENTS = { insertion: { step: 'integer', key: 'integer', comparisons: 'integer', rotations: 'integer', height: 'integer' } };

/** The greatest height an AVL tree of m nodes can have: the largest h whose sparsest tree N(h) has at most m nodes. */
export function mostHeight(m) {
  const fewest = [0, 1];
  while (fewest[fewest.length - 1] <= m) fewest.push(fewest[fewest.length - 1] + fewest[fewest.length - 2] + 1);
  return fewest.length - 2;
}

const heightOf = (t) => (t ? t.h : 0);
const update = (t) => { t.h = 1 + Math.max(heightOf(t.l), heightOf(t.r)); return t; };
const rotateRight = (t) => { const l = t.l; t.l = l.r; l.r = update(t); return update(l); };
const rotateLeft = (t) => { const r = t.r; t.r = r.l; r.l = update(t); return update(r); };

/**
 * The insertions of `keys` into an AVL tree, one record per key: the comparisons on the way down
 * (one per node passed), the rotations on the way back up (a double rotation counts two) and the
 * tree's height after it. Equal keys go right.
 */
export function replay(keys) {
  let root = null;
  let c = 0;
  let rot = 0;
  const insert = (t, k) => {
    if (!t) return { k, l: null, r: null, h: 1 };
    c++;
    if (k < t.k) t.l = insert(t.l, k);
    else t.r = insert(t.r, k);
    update(t);
    const balance = heightOf(t.l) - heightOf(t.r);
    if (balance > 1) {
      if (k < t.l.k) { rot += 1; return rotateRight(t); }
      rot += 2;
      t.l = rotateLeft(t.l);
      return rotateRight(t);
    }
    if (balance < -1) {
      if (k >= t.r.k) { rot += 1; return rotateLeft(t); }
      rot += 2;
      t.r = rotateRight(t.r);
      return rotateLeft(t);
    }
    return t;
  };
  return keys.map((k) => {
    c = 0;
    rot = 0;
    root = insert(root, k);
    return { comparisons: c, rotations: rot, height: root.h };
  });
}

/** What AVL tree sort must report for `keys`, predicted by the replay; below two keys no tree is built. */
export function predict(keys) {
  const n = keys.length;
  if (n < 2) return { n, comparisons: 0, rotations: 0, height: 0, writes: 0, aux_writes: 0 };
  const rows = replay(keys);
  const sum = (f) => rows.reduce((s, r) => s + r[f], 0);
  return { n, comparisons: sum('comparisons'), rotations: sum('rotations'), height: rows[n - 1].height, writes: n, aux_writes: n };
}

export const VALIDATORS = {
  'avl-keys-are-integers-512': {
    title: 'keys is a list of at most 512 integers',
    check(input) {
      const a = input?.keys;
      if (!Array.isArray(a)) return 'keys must be a list';
      if (a.length > MAX_KEYS) return `keys has ${a.length} items, at most ${MAX_KEYS}`;
      return a.every(isInt) ? null : 'every key must be an integer';
    },
  },
};

const OWN = {
  'avl-counts-replayed': {
    title: 'the comparisons, the rotations and the height equal those of a second AVL tree built apart from the script',
    check(input, out) {
      const p = predict(input.keys);
      for (const k of ['comparisons', 'rotations', 'height']) if (out[k] !== p[k]) return `${out[k]} ${k}, the second AVL tree gives ${p[k]}`;
      return null;
    },
  },
  'avl-height-within-bound': {
    title: 'the tree is no higher than an AVL tree of n nodes can be, H(n) from N(h) = N(h - 1) + N(h - 2) + 1',
    check(input, out) {
      const n = input.keys.length;
      const most = n < 2 ? 0 : mostHeight(n);
      return isInt(out.height) && out.height >= 0 && out.height <= most ? null : `height ${out.height}, an AVL tree of ${n} nodes is at most ${most} high`;
    },
  },
  'avl-writes-are-walk-and-nodes': {
    title: 'n array writes (the in-order walk) and n auxiliary writes (one node per key) from two keys on, none below',
    check(input, out) {
      const n = input.keys.length;
      const want = n < 2 ? 0 : n;
      if (out.writes !== want) return `${out.writes} writes, the walk writes ${want}`;
      if (out.aux_writes !== want) return `${out.aux_writes} auxiliary writes, the nodes are ${want}`;
      return null;
    },
  },
  'avl-rows-consistent': {
    title: 'one typed row per key from two keys on, in input order, each replayed against the second tree, no insertion comparing more often than the tree before it can be high; the row sums are the totals and the last height is the tree\'s',
    check(input, out) {
      const keys = input.keys;
      const n = keys.length;
      const rows = out.steps;
      if (!Array.isArray(rows)) return 'the output has no steps';
      const want = n < 2 ? 0 : n;
      if (rows.length !== want) return `${rows.length} rows, the input needs ${want} insertions`;
      const ref = want ? replay(keys) : [];
      let c = 0;
      let r = 0;
      for (let i = 0; i < rows.length; i++) {
        const row = rows[i];
        const bad = eventError(EVENTS, 'insertion', row, `row ${i + 1}`);
        if (bad) return bad;
        if (row.step !== i + 1) return `row ${i + 1}: step ${row.step}, expected ${i + 1}`;
        if (row.key !== keys[i]) return `row ${i + 1}: key ${row.key}, the input has ${keys[i]} at ${i}`;
        const before = i === 0 ? 0 : mostHeight(i);
        if (row.comparisons > before) return `row ${i + 1}: ${row.comparisons} comparisons, a tree of ${i} nodes is at most ${before} high`;
        for (const k of ['comparisons', 'rotations', 'height']) {
          if (row[k] !== ref[i][k]) return `row ${i + 1}: ${row[k]} ${k}, the second AVL tree gives ${ref[i][k]}`;
        }
        c += row.comparisons;
        r += row.rotations;
      }
      if (out.n !== n) return `n = ${out.n}, the input has ${n} keys`;
      if (c !== out.comparisons) return `rows sum to ${c} comparisons, the total says ${out.comparisons}`;
      if (r !== out.rotations) return `rows sum to ${r} rotations, the total says ${out.rotations}`;
      const last = rows.length ? rows[rows.length - 1].height : 0;
      if (last !== out.height) return `the last row's height is ${last}, the total says ${out.height}`;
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

const COUNTS = ['comparisons', 'rotations', 'height', 'writes', 'aux_writes'];
const reference = (keys) => [...keys].sort((x, y) => x - y);

export const ORACLES = {
  'avl-tree-sort-reference': {
    title: 'a reference sort, a multiset count, a second AVL tree, the AVL height bound and the rows replayed, written apart from the package',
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
  'avl-insertion-rows': {
    title: 'one insertion per frame: the key, the comparisons on its way down, the rotations that rebalanced it and the tree height after it',
    events: EVENTS,
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'insertion', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        return { step: s.step, key: s.key, comparisons: s.comparisons, rotations: s.rotations, height: s.height };
      });
    },
  },
};
