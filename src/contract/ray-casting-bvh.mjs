// The ray-casting-bvh entries of the contract registries (ADR 0032): the independent judge of
// algorithms/ray-casting-bvh/algorithm.rhai. Brute force finds the nearest hit of every ray, by the
// triangle's plane and the side of each edge, and never by the script's Möller-Trumbore test; the tree
// is judged as it is returned, and the walk is made again over it by recursion. All of it is exact: no
// product passes 2^53 while a coordinate is at most 100 in size. The package's check() is never called.
// Discovered by src/contract/modules.generated.mjs (npm run contract).
import { eventError, judgeWith } from './_judge.mjs';

/** The declared bounds. */
export const MAX_TRIANGLES = 64;
export const MAX_RAYS = 32;
export const MAX_LEAF = 16;
export const REACH = 100;
const BINS = 12;
const AXES = [0, 1, 2];
/** Never, as a time: later than every fraction. */
export const NEVER = [1, 0];

const isInt = (v) => typeof v === 'number' && Number.isInteger(v);
const isRow = (r, n) => Array.isArray(r) && r.length === n && r.every((v) => isInt(v) && Math.abs(v) <= REACH);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const minus = (a, b) => AXES.map((k) => a[k] - b[k]);
const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
/** p < q for two times [n, d], d ≥ 0. */
export const earlier = (p, q) => p[0] * q[1] < q[0] * p[1];

/** When the ray meets one triangle, in lowest terms: where it pierces the plane, if that point is on the inner side of each edge. */
export function pierce(ray, tri) {
  const o = ray.slice(0, 3);
  const d = ray.slice(3);
  const p = [tri.slice(0, 3), tri.slice(3, 6), tri.slice(6)];
  const normal = cross(minus(p[1], p[0]), minus(p[2], p[0]));
  let den = dot(normal, d);
  if (den === 0) return NEVER;
  let num = dot(normal, minus(p[0], o));
  if (den < 0) { den = -den; num = -num; }
  if (num <= 0) return NEVER;
  const g = gcd(num, den);
  [num, den] = [num / g, den / g];
  // den times the point, against den times each corner
  const at = AXES.map((k) => den * o[k] + num * d[k]);
  for (let e = 0; e < 3; e++) {
    const from = at.map((v, k) => BigInt(v - den * p[e][k]));
    const edge = minus(p[(e + 1) % 3], p[e]);
    const side = AXES.reduce((s, k) => s + BigInt(normal[k]) * (BigInt(edge[(k + 1) % 3]) * from[(k + 2) % 3] - BigInt(edge[(k + 2) % 3]) * from[(k + 1) % 3]), 0n);
    if (side < 0n) return NEVER;
  }
  return [num, den];
}

/** Brute force: the least time over every triangle. */
export const nearest = (ray, tris) => tris.map((t) => pierce(ray, t)).reduce((a, b) => (earlier(b, a) ? b : a), NEVER);

const hull = (tris, ids) => {
  const pts = ids.flatMap((i) => [tris[i].slice(0, 3), tris[i].slice(3, 6), tris[i].slice(6)]);
  return [...AXES.map((k) => Math.min(...pts.map((p) => p[k]))), ...AXES.map((k) => Math.max(...pts.map((p) => p[k])))];
};
const area = ([a, b, c, d, e, f]) => (d - a) * (e - b) + (e - b) * (f - c) + (f - c) * (d - a);

/** What a returned tree holds: the triangles under each node, or a string saying why it is no tree. */
export function read(input, out) {
  const n = input.triangles.length;
  const { nodes, order } = out;
  if (!Array.isArray(nodes) || !Array.isArray(order) || !nodes.length) return 'the output has no tree';
  if (!same([...order].sort((a, b) => a - b), Array.from({ length: n }, (_, i) => i))) return 'order does not name every triangle once';
  const under = [];
  let next = 1;
  // in the order the build numbers them: a node's children get the next two numbers, the left subtree first
  const visit = (k, start, depth) => {
    const b = nodes[k];
    if (!b || b.depth !== depth) throw new Error(`node ${k}: depth is ${b?.depth}, its place is ${depth}`);
    let ids;
    if (b.count > 0) {
      if (b.first !== start) throw new Error(`leaf ${k} starts at ${b.first}, the leaves before it end at ${start}`);
      ids = order.slice(start, start + b.count);
      if (ids.length !== b.count) throw new Error(`leaf ${k} says it holds ${b.count} triangles, order has ${ids.length} left`);
    } else {
      if (b.count !== 0 || b.first !== next) throw new Error(`node ${k}: its children are ${b.first} and the next, expected ${next}`);
      next += 2;
      const left = visit(b.first, start, depth + 1);
      ids = [...left, ...visit(b.first + 1, start + left.length, depth + 1)];
    }
    if (!same(b.box, hull(input.triangles, ids))) throw new Error(`node ${k}: the box is ${JSON.stringify(b.box)}, its triangles fill ${JSON.stringify(hull(input.triangles, ids))}`);
    under[k] = ids;
    return ids;
  };
  try { visit(0, 0, 0); } catch (e) { return e.message; }
  if (under[0].length !== n || nodes.length !== next) return `the leaves hold ${under[0].length} of ${n} triangles in ${next} of ${nodes.length} nodes`;
  return under;
}

/** The two sides of the cut that the rule makes of `ids`, null for a leaf. */
export function sides({ triangles, split, leaf }, ids) {
  if (split === 'none' || ids.length <= leaf) return null;
  const sum = (i, a) => triangles[i][a] + triangles[i][a + 3] + triangles[i][a + 6];
  const span = AXES.map((a) => { const c = ids.map((i) => sum(i, a)); return [Math.min(...c), Math.max(...c)]; });
  const wide = span.map(([lo, hi]) => hi - lo);
  const most = Math.max(...wide);
  if (most === 0) return null;
  if (split === 'median') {
    const a = wide.indexOf(most);
    const line = [...ids].sort((p, q) => sum(p, a) - sum(q, a) || p - q);
    const half = Math.floor(ids.length / 2);
    return [line.slice(0, half), line.slice(half)];
  }
  let best = Infinity;
  let cut = null;
  for (const a of AXES) {
    if (!wide[a]) continue;
    const bin = (i) => Math.min(BINS - 1, Math.floor((BINS * (sum(i, a) - span[a][0])) / wide[a]));
    for (let j = 0; j < BINS - 1; j++) {
      const l = ids.filter((i) => bin(i) <= j);
      const r = ids.filter((i) => bin(i) > j);
      const price = l.length * area(hull(triangles, l)) + r.length * area(hull(triangles, r));
      if (price < best) [best, cut] = [price, [l, r]];
    }
  }
  const whole = Math.max(1, area(hull(triangles, ids)));
  return whole + best >= ids.length * whole ? null : cut;
}

/** The tree that the rule asks for, numbered as the package numbers it: a node's children get the next two numbers. */
export function plant(input) {
  const nodes = [null];
  const order = [];
  const grow = (k, ids, depth) => {
    const cut = sides(input, ids);
    nodes[k] = { box: hull(input.triangles, ids), first: cut ? nodes.length : order.length, count: cut ? 0 : ids.length, depth };
    if (!cut) { order.push(...ids); return; }
    const l = nodes.push(null, null) - 2;
    grow(l, cut[0], depth + 1);
    grow(l + 1, cut[1], depth + 1);
  };
  grow(0, input.triangles.map((_, i) => i), 0);
  return { nodes, order };
}

/** The time a ray spends in a box, [in, out] with -1/0 and 1/0 for no bound; null when it passes beside it. */
function span(ray, box) {
  const ins = [];
  const outs = [];
  for (const a of AXES) {
    const [o, d] = [ray[a], ray[a + 3]];
    if (d === 0) { if (o < box[a] || o > box[a + 3]) return null; continue; }
    const ends = [box[a], box[a + 3]].map((side) => (d > 0 ? [side - o, d] : [o - side, -d]));
    if (d < 0) ends.reverse();
    ins.push(ends[0]);
    outs.push(ends[1]);
  }
  const from = ins.reduce((a, b) => (earlier(a, b) ? b : a));
  const to = outs.reduce((a, b) => (earlier(b, a) ? b : a));
  return earlier(to, from) ? null : [from, to];
}

/** The walk of every ray over a tree, by recursion: its rows and the triangle each ray names. */
export function replay({ triangles, rays, split }, { nodes, order }) {
  const steps = [];
  const named = rays.map((ray, r) => {
    let best = NEVER;
    let who = -1;
    const look = (k) => {
      const s = span(ray, nodes[k].box);
      const outcome = !s ? 'missed' : s[1][0] <= 0 ? 'behind' : earlier(s[0], best) ? 'entered' : 'beyond';
      steps.push({ ray: r, node: k, box: nodes[k].box, outcome, tests: 0, nearest: who });
      return outcome === 'entered' ? s[0] : null;
    };
    const walk = (k) => {
      const b = nodes[k];
      if (b.count > 0) {
        for (const i of order.slice(b.first, b.first + b.count)) {
          const t = pierce(ray, triangles[i]);
          if (earlier(t, best)) [best, who] = [t, i];
        }
        steps.push({ ray: r, node: k, box: b.box, outcome: 'tested', tests: b.count, nearest: who });
        return;
      }
      const [l, m] = [look(b.first), look(b.first + 1)];
      const rightFirst = l && m && earlier(m, l);
      if (rightFirst) walk(b.first + 1);
      if (l) walk(b.first);
      if (m && !rightFirst) walk(b.first + 1);
    };
    if (split === 'none' || look(0)) walk(0);
    return who;
  });
  return { steps, named };
}

/** What a request comes to, worked out apart from the package: each ray's triangle and time, and the box and triangle tests. */
export function answer(input) {
  const { steps, named } = replay(input, plant(input));
  return {
    hits: input.rays.map((ray, r) => [named[r], ...nearest(ray, input.triangles)]),
    counts: [steps.filter((s) => s.outcome !== 'tested').length, steps.reduce((n, s) => n + s.tests, 0)],
  };
}

export const EVENTS = {
  step: { ray: 'integer', node: 'integer', outcome: ['missed', 'behind', 'beyond', 'entered', 'tested'], tests: 'integer', nearest: 'integer' },
};

export const VALIDATORS = {
  'bvh-triangles-on-the-grid': {
    title: 'triangles is a list of 1 to 64 triangles, each nine whole numbers of at most 100 in size',
    check(input) {
      const t = input?.triangles;
      if (!Array.isArray(t) || !t.length || t.length > MAX_TRIANGLES) return `triangles must be a list of 1 to ${MAX_TRIANGLES}`;
      const i = t.findIndex((r) => !isRow(r, 9));
      return i < 0 ? null : `triangle ${i} must be nine whole numbers of at most ${REACH} in size`;
    },
  },
  'bvh-rays-have-a-direction': {
    title: 'rays is a list of at most 32 rays, each six whole numbers of at most 100 in size, the last three not all zero',
    check(input) {
      const r = input?.rays;
      if (!Array.isArray(r) || r.length > MAX_RAYS) return `rays must be a list of at most ${MAX_RAYS}`;
      const i = r.findIndex((q) => !isRow(q, 6) || (!q[3] && !q[4] && !q[5]));
      return i < 0 ? null : `ray ${i} must be six whole numbers of at most ${REACH} in size with a direction`;
    },
  },
  'bvh-split-and-leaf': {
    title: 'split is median, sah or none, and leaf a whole number from 1 to 16',
    check(input) {
      if (!['median', 'sah', 'none'].includes(input?.split)) return 'split must be median, sah or none';
      return isInt(input.leaf) && input.leaf >= 1 && input.leaf <= MAX_LEAF ? null : `leaf must be a whole number from 1 to ${MAX_LEAF}`;
    },
  },
};

export const PROPERTIES = {
  'bvh-nearest-by-brute-force': {
    title: 'each ray’s time is the least over every triangle tested one by one, and the triangle named is met at it',
    check(input, out) {
      if (!Array.isArray(out.hits) || out.hits.length !== input.rays.length) return `${out.hits?.length} hits for ${input.rays.length} rays`;
      for (const [r, ray] of input.rays.entries()) {
        const want = nearest(ray, input.triangles);
        const { time, triangle } = out.hits[r];
        if (!same(time, want)) return `ray ${r}: the time is ${JSON.stringify(time)}, brute force finds ${JSON.stringify(want)}`;
        if (want[1] === 0 ? triangle !== -1 : !input.triangles[triangle] || !same(pierce(ray, input.triangles[triangle]), want)) return `ray ${r}: triangle ${triangle} is not met at ${want[0]}/${want[1]}`;
      }
      return null;
    },
  },
  'bvh-tree-holds-every-triangle-once': {
    title: 'the nodes are one binary tree whose leaves hold every triangle once, each box the smallest around its triangles',
    check(input, out) {
      const under = read(input, out);
      if (typeof under === 'string') return under;
      const leaves = out.nodes.filter((n) => n.count > 0);
      const depth = Math.max(...leaves.map((n) => n.depth));
      return out.leaves === leaves.length && out.depth === depth ? null : `leaves ${out.leaves} and depth ${out.depth}, the tree has ${leaves.length} and ${depth}`;
    },
  },
  'bvh-splits-by-the-rule': {
    title: 'every node is cut where the chosen rule cuts it, is a leaf only when the rule makes one, and its triangles stand in the order the rule leaves',
    check(input, out) {
      const under = read(input, out);
      if (typeof under === 'string') return under;
      const set = (ids) => [...ids].sort((a, b) => a - b);
      for (const [k, n] of out.nodes.entries()) {
        const want = sides(input, under[k])?.[0];
        const got = n.count > 0 ? undefined : under[n.first];
        const say = (ids) => (ids ? `[${set(ids)}] on the left` : 'a leaf here');
        if (say(want) !== say(got)) return `node ${k}: the rule puts ${say(want)}, the tree ${say(got)}`;
      }
      // the order inside a leaf decides which of two triangles met at one time is named
      const { order } = plant(input);
      return same(out.order, order) ? null : `the leaves hold [${out.order}], the rule leaves them as [${order}]`;
    },
  },
  'bvh-walk-replays': {
    title: 'each box is entered or skipped for the reason a second walk over the same tree finds, the nearer child first',
    check(input, out) {
      const under = read(input, out);
      if (typeof under === 'string') return under;
      const want = replay(input, out);
      if (!Array.isArray(out.steps) || out.steps.length !== want.steps.length) return `the walk has ${out.steps?.length} rows, the replay ${want.steps.length}`;
      const i = want.steps.findIndex((s, k) => Object.keys(s).some((f) => !same(s[f], out.steps[k][f])));
      if (i >= 0) return `step ${i + 1} is ${JSON.stringify(out.steps[i])}, the replay has ${JSON.stringify(want.steps[i])}`;
      const r = want.named.findIndex((t, k) => t !== out.hits?.[k]?.triangle);
      return r < 0 ? null : `ray ${r} names triangle ${out.hits?.[r]?.triangle}, the replay reaches ${want.named[r]} first`;
    },
  },
  'bvh-tests-counted': {
    title: 'the totals are the tallies of the walk, beside triangles × rays for brute force',
    check(input, out) {
      const steps = Array.isArray(out.steps) ? out.steps : [];
      const boxes = steps.filter((s) => s.outcome !== 'tested').length;
      const tests = steps.reduce((n, s) => n + s.tests, 0);
      const brute = input.triangles.length * input.rays.length;
      if (out.box_tests !== boxes || out.triangle_tests !== tests) return `box_tests ${out.box_tests} and triangle_tests ${out.triangle_tests}, the walk has ${boxes} and ${tests}`;
      if (tests > brute) return `${tests} triangle tests, brute force needs ${brute}`;
      return out.brute_tests === brute ? null : `brute_tests is ${out.brute_tests}, ${input.triangles.length} triangles × ${input.rays.length} rays is ${brute}`;
    },
  },
};

export const ORACLES = {
  'bvh-brute-force': {
    title: 'every triangle against every ray, by its plane and edges, and a second walk over the returned tree',
    judge: judgeWith(PROPERTIES),
    /** null when a reference case expects what brute force and the replayed walk find, else why not. */
    caseError(c) {
      const bad = Object.values(VALIDATORS).map((v) => v.check(c?.input)).find(Boolean);
      if (bad) return bad;
      const want = answer(c.input);
      return same(c.expect, want) ? null : `expects ${JSON.stringify(c.expect)}, brute force and the replay find ${JSON.stringify(want)}`;
    },
    matchesCase(c, out) {
      const got = { hits: out.hits?.map((h) => [h.triangle, ...h.time]), counts: [out.box_tests, out.triangle_tests] };
      return same(got, c.expect) ? null : `gives ${JSON.stringify(got)}, expected ${JSON.stringify(c.expect)}`;
    },
    contradict(c) { return { ...c, expect: { ...c.expect, counts: [c.expect.counts[0], c.expect.counts[1] + 1] } }; },
  },
};

export const ADAPTERS = {
  'bvh-walk': {
    title: 'one box or leaf per frame: the ray, the node and its box, what became of it, and the nearest triangle so far',
    frames(trace) {
      if (!Array.isArray(trace)) throw new Error('the trace is not a list');
      return trace.map((s, i) => {
        const bad = eventError(EVENTS, 'step', s, `trace step ${i + 1}`);
        if (bad) throw new Error(bad);
        if (!isRow(s.box, 6)) throw new Error(`trace step ${i + 1}: box is ${JSON.stringify(s.box)}`);
        return { ray: s.ray, node: s.node, box: s.box, outcome: s.outcome, tests: s.tests, nearest: s.nearest };
      });
    },
  },
};
