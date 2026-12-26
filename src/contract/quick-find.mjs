// The quick-find entries of the contract registries (ADR 0032): the independent judge of
// algorithms/quick-find/algorithm.rhai. The sets are poured together list by list, with no array scanned.
// Who is connected is found by a search along the connections (./_union-find.mjs). It never calls the
// package's check(). Discovered by src/contract/modules.generated.mjs (npm run contract).
import { once } from './_graph-search.mjs';
import { adapter, connected, oracle, replays, requestError } from './_union-find.mjs';

/** The documented run: the first site's whole set takes the second's id, and every site is looked at. */
export const relabel = once(({ sites, pairs }) => {
  let sets = Array.from({ length: sites }, (_, v) => ({ id: v, members: [v] }));
  const setOf = (v) => sets.find((s) => s.members.includes(v));
  const steps = pairs.map(([first, second]) => {
    const from = setOf(first), to = setOf(second);
    if (from === to) return { first, second, moved: 0, root: to.id, under: -1, left: sets.length, accesses: 2 };
    sets = sets.filter((s) => s !== from);
    to.members = [...to.members, ...from.members];
    const moved = from.members.length;
    return { first, second, moved, root: to.id, under: from.id, left: sets.length, accesses: 2 + sites + moved };
  });
  const id = Array.from({ length: sites }, (_, v) => setOf(v).id);
  return { sites, components: sets.length, accesses: steps.reduce((sum, s) => sum + s.accesses, sites), id, steps };
});

export const VALIDATORS = {
  'sites-and-connections': { title: 'at most 300 sites and 3,000 connections between them', check: requestError },
};

export const PROPERTIES = {
  'one-id-exactly-when-connected': { ...connected((out) => out.id), title: 'two sites carry one id exactly when a chain of connections leads from one to the other, and the components are counted right' },
  'quick-find-replays': replays('each connection gives the first site\'s whole set the id of the second, and every read and write of the array is counted', relabel),
};

export const expected = (input) => { const { id, components, accesses } = relabel(input); return { id, components, accesses }; };

export const ORACLES = {
  'quick-find-reference': oracle('a search along the connections for the sets, and the unions made again on lists of sites', PROPERTIES, expected),
};

export const ADAPTERS = {
  'ids-rewritten': adapter('one connection per frame: the id that stays, the one given up, and how many sites were rewritten', 'moved'),
};
