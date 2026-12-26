// The weighted-quick-union entries of the contract registries (ADR 0032): the independent judge of
// algorithms/weighted-quick-union/algorithm.rhai. The connections are replayed with the find written by recursion, and the sites of each tree are counted.
// Who is connected is found by a search along the connections (./_union-find.mjs). It never calls the
// package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { connected, deepestError, lg, oracle, replay, replays, trees } from './_union-find.mjs';

const reference = replay('size');
const joined = connected();

/** Each root's size is a count of its tree, and no way is longer than lg of it: shared with path compression. */
export function sizesError(out) {
  const bad = trees(out.parent ?? []).find((t) => out.size?.[t.root] !== t.sites || t.depth > lg(t.sites));
  return bad ? `the tree of root ${bad.root} holds ${bad.sites} sites and is ${bad.depth} links deep; its size says ${out.size?.[bad.root]}, and lg of ${bad.sites} is ${lg(bad.sites)}` : deepestError(out);
}

export const PROPERTIES = {
  'sizes-counted-and-ways-within-lg': { title: 'each root holds the number of sites of its tree, and no site is more than lg of that number below it', check: (_, out) => sizesError(out) },
  'weighted-quick-union-replays': replays('each connection hangs the tree with fewer sites under the other, on a tie the second under the first, and every read and write is counted', reference),
};

export const expected = (input) => { const { parent, size, components, accesses } = reference(input); return { parent, size, components, accesses }; };

export const ORACLES = {
  'weighted-quick-union-reference': oracle('a search along the connections for the sets, every tree counted, and the finds climbed again by recursion', { 'one-root-exactly-when-connected': joined, ...PROPERTIES }, expected),
};
