// The union-by-rank entries of the contract registries (ADR 0032): the independent judge of
// algorithms/union-by-rank/algorithm.rhai. The connections are replayed with the find written by recursion, and every tree is measured.
// Who is connected is found by a search along the connections (./_union-find.mjs). It never calls the
// package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { connected, deepestError, lg, oracle, replay, replays, trees } from './_union-find.mjs';

const reference = replay('rank');
const joined = connected();

/** Each root's rank is the depth of its tree, and at most lg of its sites. */
function ranksError(out) {
  const bad = trees(out.parent ?? []).find((t) => out.rank?.[t.root] !== t.depth || t.depth > lg(t.sites));
  return bad ? `the tree of root ${bad.root} is ${bad.depth} links deep over ${bad.sites} sites; its rank says ${out.rank?.[bad.root]}, and lg of ${bad.sites} is ${lg(bad.sites)}` : deepestError(out);
}

export const PROPERTIES = {
  'rank-is-the-depth-within-lg': { title: 'the rank of each root is the depth of its tree, and at most lg of the sites it stands over', check: (_, out) => ranksError(out) },
  'union-by-rank-replays': replays('each connection hangs the root of lower rank under the other, a tie raises the first root\'s rank by one, and every read and write is counted', reference),
};

export const expected = (input) => { const { parent, rank, components, accesses } = reference(input); return { parent, rank, components, accesses }; };

export const ORACLES = {
  'union-by-rank-reference': oracle('a search along the connections for the sets, every tree measured, and the finds climbed again by recursion', { 'one-root-exactly-when-connected': joined, ...PROPERTIES }, expected),
};
