//! # Ray casting with a bounding volume hierarchy
//!
//! The nearest triangle each ray meets, found through a tree of boxes that lets the ray skip
//! almost every other triangle.
//!
//! Triangles are nine whole numbers, three corners `[x, y, z]`; a ray is six, its start and its
//! direction. `nodes` is the tree: the box of each node, then for an interior node its left child
//! (the right one follows it) and for a leaf its run in `order`. A split halves the triangles at
//! the median of their centroids (`median`), takes the cheapest of 11 cuts an axis by surface area
//! (`sah`), or is not made at all (`none`), and then every ray tests every triangle.
//!
//! A hit's `time` is the exact fraction t at which start + t · direction meets the triangle, in
//! lowest terms; `[1, 0]` is never. `steps` has one row per box or leaf the walk looks at: a box
//! can be `missed`, lie `behind` the start, begin `beyond` the nearest hit so far, or be `entered`.
//! Every tree gives the same times; of triangles met at the same time it names the first it tests.

fn example() {
    #{
        triangles: [
            [3, 3, 6, 9, 3, 9, 3, 9, 6],
            [0, 0, 6, 6, 0, 6, 0, 6, 6],
            [3, 3, 15, 9, 3, 21, 3, 9, 18],
            [9, 0, 12, 15, 0, 15, 9, 6, 18],
            [6, 0, 12, 12, 0, 12, 6, 6, 15],
            [6, 0, 12, 12, 0, 15, 6, 6, 12],
        ],
        rays: [[1, 1, -3, 0, 0, 1], [7, 4, 20, 0, 0, -2], [2, 2, 8, 1, 0, 1]],
        split: "median",
        leaf: 1,
    }
}

fn meta() {
    #{
        entry: "ray-casting-bvh",
        params: #{
            triangles: #{
                max_items: 64,
                help: "the triangles [ax, ay, az, bx, by, bz, cx, cy, cz], whole numbers of at most 100 in size",
            },
            rays: #{
                max_items: 32,
                help: "the rays [ox, oy, oz, dx, dy, dz], whole numbers of at most 100 in size, the direction not zero",
            },
            split: #{
                options: ["median", "sah", "none"],
                help: "how the tree is split: object median, surface area heuristic, or no tree",
            },
            leaf: #{ min: 1, max: 16, step: 1, help: "the most triangles a leaf holds without trying a split" },
        },
        views: [#{ kind: "readouts", keys: ["triangle_tests", "box_tests", "brute_tests", "leaves", "depth"] }],
    }
}

fn whole(list, size, what) {
    if type_of(list) != "array" || list.len() != size {
        throw `${what} is ${size} whole numbers`;
    }
    for v in list {
        if type_of(v) != "i64" || v > 100 || v < -100 {
            throw "a coordinate is a whole number of at most 100 in size";
        }
    }
}

// Fractions are pairs [n, d] with d ≥ 0: [1, 0] is later than every time, [-1, 0] earlier.
fn less(p, q) {
    p[0] * q[1] < q[0] * p[1]
}

fn lowest(p) {
    let a = p[0];
    let b = p[1];
    while b != 0 {
        let r = a % b;
        a = b;
        b = r;
    }
    [p[0] / a, p[1] / a]
}

// The box around some triangles, [min x, y, z, max x, y, z].
fn hull(tris, ids) {
    let b = [100, 100, 100, -100, -100, -100];
    for i in ids {
        let t = tris[i];
        for k in 0..9 {
            let a = k % 3;
            b[a] = min(b[a], t[k]);
            b[a + 3] = max(b[a + 3], t[k]);
        }
    }
    b
}

// Half the surface of a box.
fn area(b) {
    let x = b[3] - b[0];
    let y = b[4] - b[1];
    let z = b[5] - b[2];
    x * y + y * z + z * x
}

// The slab of 12 a centroid falls into, from its distance to the first centroid and the spread.
fn slab(from_low, spread) {
    min(11, 12 * from_low / spread)
}

// The triangles to the left of the cheapest of the 11 cuts an axis; none when a leaf costs no more.
// The first centroid falls into slab 0 and the last into slab 11, so no cut leaves a side empty.
fn cheapest(tris, sums, ids, low, spread) {
    let best = -1;
    let left = [];
    for a in 0..3 {
        if spread[a] == 0 {
            continue;
        }
        let bins = [];
        for j in 0..12 {
            bins.push([]);
        }
        for i in ids {
            let j = slab(sums[i][a] - low[a], spread[a]);
            bins[j].push(i);
        }
        let right = [];
        right.pad(12, 0);
        let some = [];
        for k in 0..11 {
            some += bins[11 - k];
            right[11 - k] = some.len() * area(hull(tris, some));
        }
        some = [];
        for j in 0..11 {
            some += bins[j];
            let price = some.len() * area(hull(tris, some)) + right[j + 1];
            if best < 0 || price < best {
                best = price;
                left = some;
            }
        }
    }
    // a step down the tree costs one triangle test: 1 + price / area against one test a triangle
    let whole = max(1, area(hull(tris, ids)));
    if whole + best >= ids.len() * whole { [] } else { left }
}

// Cuts `ids` in two, or answers no parts for a leaf. `sums` holds three times each centroid.
fn cut(tris, sums, ids, split) {
    let low = [];
    let spread = [];
    for a in 0..3 {
        let lo = 300;
        let hi = -300;
        for i in ids {
            lo = min(lo, sums[i][a]);
            hi = max(hi, sums[i][a]);
        }
        low.push(lo);
        spread.push(hi - lo);
    }
    let axis = if spread[0] >= spread[1] && spread[0] >= spread[2] { 0 } else if spread[1] >= spread[2] { 1 } else { 2 };
    if spread[axis] == 0 {
        return [];
    }
    if split == "sah" {
        let left = cheapest(tris, sums, ids, low, spread);
        return if left.is_empty() { [] } else { [ids.filter(|i| left.contains(i)), ids.filter(|i| !left.contains(i))] };
    }
    let keys = ids.map(|i| (sums[i][axis] + 300) * 64 + i);
    keys.sort();
    let sorted = keys.map(|k| k % 64);
    [sorted.extract(0, ids.len() / 2), sorted.extract(ids.len() / 2)]
}

fn build(tris, split, leaf) {
    let sums = tris.map(|t| [t[0] + t[3] + t[6], t[1] + t[4] + t[7], t[2] + t[5] + t[8]]);
    let ids = [];
    for i in 0..tris.len() {
        ids.push(i);
    }
    let order = [];
    let nodes = [()];
    let work = [[0, ids, 0]];
    while !work.is_empty() {
        let job = work.pop();
        let ids = job[1];
        let parts = if split == "none" || ids.len() <= leaf { [] } else { cut(tris, sums, ids, split) };
        let node = #{ box: hull(tris, ids), first: order.len(), count: ids.len(), depth: job[2] };
        if parts.is_empty() {
            order += ids;
        } else {
            node.first = nodes.len();
            node.count = 0;
            work.push([nodes.len() + 1, parts[1], job[2] + 1]);
            work.push([nodes.len(), parts[0], job[2] + 1]);
            nodes += [(), ()];
        }
        nodes[job[0]] = node;
    }
    #{ order: order, nodes: nodes }
}

// Möller and Trumbore: the time at which the ray meets the triangle, or never. The two weights and
// the time are fractions over one determinant, so whole numbers decide everything.
fn meet(r, t) {
    let e1 = [t[3] - t[0], t[4] - t[1], t[5] - t[2]];
    let e2 = [t[6] - t[0], t[7] - t[1], t[8] - t[2]];
    let s = [r[0] - t[0], r[1] - t[1], r[2] - t[2]];
    let p = [r[4] * e2[2] - r[5] * e2[1], r[5] * e2[0] - r[3] * e2[2], r[3] * e2[1] - r[4] * e2[0]];
    let q = [s[1] * e1[2] - s[2] * e1[1], s[2] * e1[0] - s[0] * e1[2], s[0] * e1[1] - s[1] * e1[0]];
    let det = e1[0] * p[0] + e1[1] * p[1] + e1[2] * p[2];
    let side = if det < 0 { -1 } else { 1 };
    det *= side;
    let u = side * (s[0] * p[0] + s[1] * p[1] + s[2] * p[2]);
    let v = side * (r[3] * q[0] + r[4] * q[1] + r[5] * q[2]);
    let w = side * (e2[0] * q[0] + e2[1] * q[1] + e2[2] * q[2]);
    if det == 0 || u < 0 || v < 0 || u + v > det || w <= 0 { [1, 0] } else { [w, det] }
}

// The slab test: when the ray is inside all three slabs at once, and what that says of the box.
fn look(r, box, nearest) {
    let from = [-1, 0];
    let to = [1, 0];
    for a in 0..3 {
        let o = r[a];
        let d = r[a + 3];
        if d == 0 {
            if o < box[a] || o > box[a + 3] {
                return #{ outcome: "missed", from: from };
            }
            continue;
        }
        let x = if d > 0 { [box[a] - o, d] } else { [o - box[a + 3], -d] };
        let y = if d > 0 { [box[a + 3] - o, d] } else { [o - box[a], -d] };
        if less(from, x) {
            from = x;
        }
        if less(y, to) {
            to = y;
        }
    }
    let outcome = if less(to, from) { "missed" } else if to[0] <= 0 { "behind" } else if less(from, nearest) { "entered" } else { "beyond" };
    #{ outcome: outcome, from: from }
}

fn run(input) {
    let tris = input.triangles;
    let rays = input.rays;
    if tris.is_empty() {
        throw "at least one triangle";
    }
    for t in tris {
        whole(t, 9, "a triangle");
    }
    for r in rays {
        whole(r, 6, "a ray");
        if r[3] == 0 && r[4] == 0 && r[5] == 0 {
            throw "a ray needs a direction";
        }
    }
    let tree = build(tris, input.split, input.leaf);
    let nodes = tree.nodes;
    let hits = [];
    let steps = [];
    let box_tests = 0;
    let triangle_tests = 0;
    for k in 0..rays.len() {
        let r = rays[k];
        let near = [1, 0];
        let named = -1;
        let stack = [0];
        if input.split != "none" {
            let seen = look(r, nodes[0].box, near);
            box_tests += 1;
            steps.push(#{ ray: k, node: 0, box: nodes[0].box, outcome: seen.outcome, tests: 0, nearest: -1 });
            if seen.outcome != "entered" {
                stack.clear();
            }
        }
        while !stack.is_empty() {
            let at = stack.pop();
            let node = nodes[at];
            if node.count > 0 {
                for i in tree.order.extract(node.first, node.count) {
                    let t = meet(r, tris[i]);
                    if less(t, near) {
                        near = t;
                        named = i;
                    }
                }
                triangle_tests += node.count;
                steps.push(#{ ray: k, node: at, box: node.box, outcome: "tested", tests: node.count, nearest: named });
                continue;
            }
            let open = [];
            for c in node.first..node.first + 2 {
                let seen = look(r, nodes[c].box, near);
                box_tests += 1;
                steps.push(#{ ray: k, node: c, box: nodes[c].box, outcome: seen.outcome, tests: 0, nearest: named });
                if seen.outcome == "entered" {
                    open.push([c, seen.from]);
                }
            }
            // the one entered first is walked first, so it goes on the stack last
            if open.len() == 2 && !less(open[1][1], open[0][1]) {
                open.reverse();
            }
            for c in open {
                stack.push(c[0]);
            }
        }
        hits.push(#{ triangle: named, time: lowest(near) });
    }
    let leaves = nodes.filter(|n| n.count > 0);
    let depth = 0;
    for n in leaves {
        depth = max(depth, n.depth);
    }
    #{
        order: tree.order,
        nodes: nodes,
        leaves: leaves.len(),
        depth: depth,
        hits: hits,
        box_tests: box_tests,
        triangle_tests: triangle_tests,
        brute_tests: tris.len() * rays.len(),
        steps: steps,
    }
}

// Six times the signed volume of the tetrahedron on three edges from one corner.
fn volume(a, b, c) {
    a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0])
}

// Another triangle test: the ray's line passes inside when it has the three edges on one side, and
// the time is the ratio of the start's volume over the triangle to that of a unit of direction.
fn crossing(r, t) {
    let d = [r[3], r[4], r[5]];
    let a = [t[0] - r[0], t[1] - r[1], t[2] - r[2]];
    let b = [t[3] - r[0], t[4] - r[1], t[5] - r[2]];
    let c = [t[6] - r[0], t[7] - r[1], t[8] - r[2]];
    let sides = [volume(d, a, b), volume(d, b, c), volume(d, c, a)];
    let all = sides[0] + sides[1] + sides[2];
    let high = volume(a, b, c);
    if all == 0 || sides.some(|s| s * all < 0) || high * all <= 0 { [1, 0] } else { [abs(high), abs(all)] }
}

// When a ray enters and leaves a box, in units of 1 / `unit`, a common multiple of its direction's parts.
fn stay(r, box, unit) {
    let from = -1_000_000_000;
    let to = 1_000_000_000;
    for a in 0..3 {
        let one = [box[a] - r[a], box[a + 3] - r[a]];
        if r[a + 3] == 0 {
            if one[0] * one[1] > 0 {
                return [1, 0];
            }
        } else {
            let x = one[0] * (unit / r[a + 3]);
            let y = one[1] * (unit / r[a + 3]);
            from = max(from, min(x, y));
            to = min(to, max(x, y));
        }
    }
    [from, to]
}

// The run of `order` under each node, read from the last node to the first, with the boxes, depths and
// parents that go with it; no runs when anything does not fit.
fn runs(input, output) {
    let tris = input.triangles;
    let nodes = output.nodes;
    let below = [];
    below.pad(nodes.len(), ());
    for back in 0..nodes.len() {
        let k = nodes.len() - 1 - back;
        let n = nodes[k];
        if n.count > 0 {
            below[k] = [n.first, n.count];
        } else {
            let l = n.first;
            if n.count != 0 || l <= k || l + 1 >= nodes.len() || nodes[l].depth != n.depth + 1 || nodes[l + 1].depth != n.depth + 1 {
                return [];
            }
            if below[l][0] + below[l][1] != below[l + 1][0] {
                return [];
            }
            below[k] = [below[l][0], below[l][1] + below[l + 1][1]];
        }
        if n.box != hull(tris, output.order.extract(below[k][0], below[k][1])) {
            return [];
        }
    }
    if nodes[0].depth == 0 && below[0] == [0, tris.len()] { below } else { [] }
}

// Whether the split of a node is the one the rule asks for: by medians, the halves lie on two sides
// along the longest axis; by surface area, no cut of the 33 is cheaper, and none before it as cheap.
fn fair(input, ids, left) {
    let tris = input.triangles;
    let n = ids.len();
    if input.split == "none" || n <= input.leaf {
        return left == 0;
    }
    let centre = |i, a| tris[i][a] + tris[i][a + 3] + tris[i][a + 6];
    let lows = [];
    let wide = [];
    for a in 0..3 {
        let c = ids.map(|i| centre.call(i, a));
        c.sort();
        lows.push(c[0]);
        wide.push(c[n - 1] - c[0]);
    }
    let most = max(wide[0], max(wide[1], wide[2]));
    if most == 0 {
        return left == 0;
    }
    if input.split == "median" {
        let axis = wide.index_of(most);
        let l = ids.extract(0, left).map(|i| [centre.call(i, axis), i]);
        let r = ids.extract(left).map(|i| [centre.call(i, axis), i]);
        return left == n / 2 && l.all(|p| r.all(|q| p[0] < q[0] || (p[0] == q[0] && p[1] < q[1])));
    }
    let size = max(1, area(hull(tris, ids)));
    let best = (n - 1) * size;
    let chosen = [];
    for a in 0..3 {
        for j in 0..11 {
            if wide[a] == 0 {
                continue;
            }
            let l = ids.filter(|i| slab(centre.call(i, a) - lows[a], wide[a]) <= j);
            let r = ids.filter(|i| slab(centre.call(i, a) - lows[a], wide[a]) > j);
            let price = l.len() * area(hull(tris, l)) + r.len() * area(hull(tris, r));
            if price < best {
                best = price;
                chosen = l;
            }
        }
    }
    chosen.len() == left && ids.extract(0, left).all(|i| chosen.contains(i))
}

// Independent of `run`: every triangle is tested against every ray by signed volumes, so the times are
// brute force's; the tree is read back from its leaves and each split judged on its own; and the walk
// is followed row by row, each box decided on whole multiples of a common fraction of the ray.
fn check(input, output) {
    let tris = input.triangles;
    let nodes = output.nodes;
    let order = output.order;
    let sorted = order;
    sorted.sort();
    if sorted.len() != tris.len() || output.hits.len() != input.rays.len() || output.brute_tests != tris.len() * input.rays.len() {
        return false;
    }
    for i in 0..sorted.len() {
        if sorted[i] != i {
            return false;
        }
    }
    let below = runs(input, output);
    if below.is_empty() {
        return false;
    }
    let leaves = 0;
    let deepest = 0;
    for k in 0..nodes.len() {
        let n = nodes[k];
        let left = if n.count > 0 { 0 } else { below[n.first][1] };
        if !fair(input, order.extract(below[k][0], below[k][1]), left) {
            return false;
        }
        if n.count > 0 {
            leaves += 1;
        }
        deepest = max(deepest, n.depth);
    }
    if output.leaves != leaves || nodes.len() != 2 * leaves - 1 || output.depth != deepest {
        return false;
    }
    let at = 0;
    let boxes = 0;
    let tests = 0;
    for k in 0..input.rays.len() {
        let r = input.rays[k];
        let hit = output.hits[k];
        let times = tris.map(|t| crossing(r, t));
        let first = [1, 0];
        for t in times {
            if less(t, first) {
                first = t;
            }
        }
        if hit.time != lowest(first) || (hit.triangle < 0) != (first[1] == 0) {
            return false;
        }
        let unit = 1;
        for a in 3..6 {
            if r[a] != 0 {
                unit *= abs(r[a]);
            }
        }
        let near = [1, 0];
        let named = -1;
        // what the walk still has to look at: [node, is it a box to test, when its box is entered]
        let due = if input.split == "none" { [[0, false, 0]] } else { [[0, true, 0]] };
        let pair = [];
        while !due.is_empty() {
            let next = due.pop();
            let n = nodes[next[0]];
            if !next[1] && n.count == 0 {
                pair = [];
                due.push([n.first + 1, true, 0]);
                due.push([n.first, true, 0]);
                continue;
            }
            if at >= output.steps.len() {
                return false;
            }
            let row = output.steps[at];
            at += 1;
            let want = "tested";
            if next[1] {
                boxes += 1;
                let s = stay(r, n.box, unit);
                want = if s[0] > s[1] { "missed" } else if s[1] <= 0 { "behind" } else if s[0] * near[1] >= near[0] * unit { "beyond" } else { "entered" };
                if want == "entered" {
                    pair.push([next[0], false, s[0]]);
                }
                // both boxes of a pair are looked at before either is walked, the later one last
                if due.is_empty() || !due[due.len() - 1][1] {
                    pair.sort(|p, q| if p[2] == q[2] { q[0] - p[0] } else { q[2] - p[2] });
                    due += pair;
                }
            } else {
                tests += n.count;
                for i in order.extract(n.first, n.count) {
                    if less(times[i], near) {
                        near = times[i];
                        named = i;
                    }
                }
            }
            let cost = if next[1] { 0 } else { n.count };
            if row.ray != k || row.node != next[0] || row.box != n.box || row.outcome != want || row.tests != cost || row.nearest != named {
                return false;
            }
        }
        if named != hit.triangle {
            return false;
        }
    }
    at == output.steps.len() && output.box_tests == boxes && output.triangle_tests == tests
}
