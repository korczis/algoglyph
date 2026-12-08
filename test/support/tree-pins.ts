// What the tree engine's recorded hashes (test/controls-*.test.ts) cover, named instead of
// globbed: a kernel or an input shape added later is pinned by its own tests and never changes a
// recorded hash, while a pinned one that changes or disappears still turns its pin red.
import type { ParamDef } from '../../src/core/plate';
import { SHAPES, type InputKind } from '../../src/engines/tree/trace';

/** The tree kernels the pins were recorded over, in module order. */
export const PINNED_KERNELS: readonly string[] = [
  'avl-tree', 'b-tree', 'binary-heap', 'binary-trie', 'binomial-queue', 'bst-delete-join',
  'bst-root-insertion', 'bst-rotations', 'bst-search-insert', 'digital-search-tree',
  'huffman-coding', 'multiway-trie', 'path-compression', 'patricia-trie', 'quick-find',
  'quick-union', 'randomized-bst', 'red-black-tree', 'replacement-selection', 'splay-tree',
  'ternary-search-trie', 'tree-traversal', 'two-three-four-tree', 'weighted-quick-union',
];

/** Each input kind's shapes the pins were recorded over, in the order the plates offer them. */
export const PINNED_SHAPES: Readonly<Record<InputKind, readonly string[]>> = {
  keys: ['random', 'ascending', 'descending', 'zigzag'],
  bits: ['random', 'ascending', 'clustered'],
  words: ['random', 'ascending', 'prefixes'],
  pairs: ['random', 'chain', 'clusters'],
  weights: ['zipf', 'uniform', 'fibonacci'],
};

/** The pinned shapes of a kind; one the engine no longer offers throws, so its pin fails. */
export function pinnedShapes(kind: InputKind): readonly string[] {
  const offered = SHAPES[kind].map((s) => s.value);
  const gone = PINNED_SHAPES[kind].filter((v) => !offered.includes(v));
  if (gone.length) throw new Error(`pinned ${kind} shapes no longer offered: ${gone.join(', ')}`);
  return PINNED_SHAPES[kind];
}

/** A plate's controls as the pins saw them: its input select offers the pinned shapes only. */
export const asPinned = (defs: ParamDef[], kind: InputKind): ParamDef[] => defs.map((d) =>
  (d.kind === 'select' && d.key === 'shape'
    ? { ...d, options: d.options.filter((o) => PINNED_SHAPES[kind].includes(o.value)) }
    : d));
