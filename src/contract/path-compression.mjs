// The path-compression entries of the contract registries (ADR 0032): the independent judge of
// algorithms/path-compression/algorithm.rhai. The connections are replayed with a find by recursion that points at the root on its way back.
// Who is connected is found by a search along the connections (./_union-find.mjs). It never calls the
// package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { connected, oracle, replay, replays } from './_union-find.mjs';
import { sizesError } from './weighted-quick-union.mjs';

const reference = replay('size', true);
const joined = connected();

export const PROPERTIES = {
  'sizes-counted-no-way-past-lg': { title: 'each root holds the number of sites of its tree, and no way is longer than lg of that number', check: (_, out) => sizesError(out) },
  'path-compression-replays': replays('each find points every site it passed at the root, each union hangs the tree with fewer sites under the other, and every read and write is counted', reference),
};

export const expected = (input) => { const { parent, size, components, accesses } = reference(input); return { parent, size, components, accesses }; };

export const ORACLES = {
  'path-compression-reference': oracle('a search along the connections for the sets, every tree counted, and the finds made again by recursion', { 'one-root-exactly-when-connected': joined, ...PROPERTIES }, expected),
};
