// The quick-union entries of the contract registries (ADR 0032): the independent judge of
// algorithms/quick-union/algorithm.rhai. The connections are replayed with the find written by recursion.
// Who is connected is found by a search along the connections (./_union-find.mjs). It never calls the
// package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { adapter, connected, deepestError, oracle, replay, replays } from './_union-find.mjs';

const reference = replay('none');

export const PROPERTIES = {
  'one-root-exactly-when-connected': connected(),
  'deepest-way-walked': { title: 'deepest is the longest way from a site up to its root', check: (_, out) => deepestError(out) },
  'quick-union-replays': replays('each connection hangs the first site\'s root under the second\'s, and every read and write of the array is counted', reference),
};

export const expected = (input) => { const { parent, components, accesses } = reference(input); return { parent, components, accesses }; };

export const ORACLES = {
  'quick-union-reference': oracle('a search along the connections for the sets, and the finds climbed again by recursion', PROPERTIES, expected),
};

export const ADAPTERS = {
  'roots-joined': adapter('one connection per frame: the links its two finds climbed, the root that stays and the one that went under it', 'links'),
};
