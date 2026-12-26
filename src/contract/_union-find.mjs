// What the judges of the union-find packages share. A helper, not a registry module: the underscore keeps
// it out of modules.generated.mjs. The connections are replayed on a map from site to parent with the find
// written by recursion, and who is connected is found apart from it, by a search along the connections.
import { judgeWith } from './_judge.mjs';
import { incidence, once } from './_graph-search.mjs';
import { fieldError, rowsAdapter, rowsError, text } from './_weighted-graph.mjs';

/** The declared bounds of the packages' parameters (meta().params). */
export const SITES = 300, PAIRS = 3000;

/** What is wrong with a request { sites, pairs: [site, site][] }, or null. */
export function requestError(input) {
  const n = input?.sites, pairs = input?.pairs;
  if (!Number.isInteger(n) || n < 1 || n > SITES) return `sites must be an integer from 1 to ${SITES}`;
  if (!Array.isArray(pairs) || pairs.length > PAIRS) return `pairs must be a list of at most ${PAIRS} connections`;
  const bad = pairs.findIndex((c) => !Array.isArray(c) || c.length !== 2 || !c.every((v) => Number.isInteger(v) && v >= 0 && v < n));
  return bad < 0 ? null : `connection ${bad + 1} is not [site, site] with both from 0 to ${n - 1}`;
}

/** For each site the least site the connections join it to, by a search from every site not yet met. */
export const leaders = once(({ sites, pairs }) => {
  const at = incidence({ vertices: sites, edges: pairs });
  const leader = new Array(sites).fill(-1);
  for (let s = 0; s < sites; s++) {
    if (leader[s] >= 0) continue;
    leader[s] = s;
    for (const met = [s]; met.length;) for (const [, w] of at[met.pop()]) if (leader[w] < 0) { leader[w] = s; met.push(w); }
  }
  return leader;
});

/** The way from v up to its root, v first, or null when it never gets there. */
export function way(parent, v, met = []) {
  if (!(v in parent) || met.includes(v)) return null;
  return parent[v] === v ? [...met, v] : way(parent, parent[v], [...met, v]);
}

/**
 * The documented run on a forest: `rule` is what the union compares ('none', 'size' or 'rank'), and with
 * `compress` a find points every site it passes at the root. The numbers count reads and writes.
 */
export const replay = (rule, compress = false) => once(({ sites, pairs }) => {
  const parent = Array.from({ length: sites }, (_, v) => v), weight = parent.map(() => (rule === 'size' ? 1 : 0));
  let left = sites;
  const find = (v) => (parent[v] === v ? { root: v, links: 0 } : ((up) => { if (compress) parent[v] = up.root; return { root: up.root, links: up.links + 1 }; })(find(parent[v])));
  const steps = pairs.map(([first, second]) => {
    const a = find(first), b = find(second), links = a.links + b.links;
    let root = b.root, under = a.root, accesses = 2 + links * (compress ? 3 : 1);
    if (a.root === b.root) return { first, second, links, root, under: -1, left, accesses };
    if (rule !== 'none' && weight[a.root] >= weight[b.root]) [root, under] = [under, root];
    const tie = rule === 'rank' && weight[root] === weight[under];
    accesses += { none: 1, size: 4, rank: tie ? 4 : 3 }[rule];
    weight[root] += rule === 'size' ? weight[under] : Number(tie);
    parent[under] = root;
    left--;
    return { first, second, links, root, under, left, accesses };
  });
  const filled = rule === 'none' ? sites : 2 * sites;
  const out = { sites, components: left, accesses: steps.reduce((sum, s) => sum + s.accesses, filled), parent, steps };
  return rule === 'none' ? out : { ...out, [rule]: weight };
});

/** Why `root` (each site's root) does not name the sets of connected sites, or null. */
export function setsError(input, out, root) {
  const leader = leaders(input), count = new Set(leader).size;
  if (root?.length !== input.sites) return `the answer holds ${root?.length ?? 'no'} sites, not ${input.sites}`;
  const lost = root.findIndex((r) => !(r in leader));
  if (lost >= 0) return `a find from site ${lost} ends at no site`;
  for (let v = 0; v < root.length; v++) {
    if (leader[root[v]] !== leader[v]) return `site ${v} stands under ${root[v]}, which it is not connected to`;
    if (root[v] !== root[leader[v]]) return `sites ${leader[v]} and ${v} are connected but stand under ${root[leader[v]]} and ${root[v]}`;
  }
  return out.components === count ? null : `components is ${out.components}, the connections leave ${count}`;
}

const rootsOf = (parent) => parent?.map((_, v) => way(parent, v)?.at(-1) ?? -1);

/** Every tree as { root, sites, depth }: its sites counted and its deepest way walked. */
export function trees(parent) {
  const found = new Map();
  parent.forEach((_, v) => {
    const up = way(parent, v);
    if (!up) throw new Error(`a find from site ${v} never ends`);
    const t = found.get(up.at(-1)) ?? { root: up.at(-1), sites: 0, depth: 0 };
    found.set(t.root, { ...t, sites: t.sites + 1, depth: Math.max(t.depth, up.length - 1) });
  });
  return [...found.values()];
}

export const lg = (n) => Math.floor(Math.log2(n));

/** `deepest` is the longest way of the forest, or what is wrong with it. */
export function deepestError(out) {
  const most = Math.max(...trees(out.parent ?? []).map((t) => t.depth));
  return out.deepest === most ? null : `deepest is ${out.deepest}, the longest way up has ${most} links`;
}

/** The property all five packages promise, with where the package keeps each site's set. */
export const connected = (of = (out) => rootsOf(out.parent)) => ({
  title: 'two sites stand under one root exactly when a chain of connections leads from one to the other, and the components are counted right',
  check: (input, out) => setsError(input, out, of(out)),
});

/** The property that the run, access by access, is the documented one. */
export const replays = (title, reference) => ({
  title,
  check(input, out) {
    const { steps, ...want } = reference(input);
    return rowsError(out.steps, steps) ?? fieldError(out, want);
  },
});

const INTEGERS = (names) => Object.fromEntries(names.map((k) => [k, 'integer']));

/** The trace adapter: one connection per frame. `third` is what the finds or the union are measured by. */
export const adapter = (title, third) => rowsAdapter(title, { connect: INTEGERS(['first', 'second', third, 'root', 'under', 'left', 'accesses']) });

/** The oracle of one package: its properties, and its cases restated by `expected`. */
export const oracle = (title, PROPERTIES, expected) => ({
  title,
  judge: judgeWith(PROPERTIES),
  caseError(c) {
    const refused = requestError(c?.input);
    if (refused) return `the case is no valid request: ${refused}`;
    const bad = fieldError(c.expect, expected(c.input));
    if (bad) return `the expectation differs from the reference: ${bad}`;
    const sets = new Set(leaders(c.input)).size;
    return sets === c.expect.components ? null : `the case leaves ${sets} components, not ${text(c.expect.components)}`;
  },
  matchesCase: (c, out) => fieldError(out, c.expect),
  contradict: (c) => ({ ...c, expect: { ...c.expect, components: c.expect.components + 1 } }),
});
